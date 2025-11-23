import { GoogleGenAI } from "@google/genai";
import { NewsResponse, NewsItem } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MODEL_NAME = 'gemini-2.5-flash';
const TTS_MODEL_NAME = 'gemini-2.5-flash-preview-tts';

export const fetchAndSummarizeNews = async (rawDocContent: string): Promise<NewsResponse> => {
  try {
    const prompt = `
      You are a strict data extraction assistant.
      The provided document contains news items that are ALREADY summarized.
      Your task is to EXTRACT them exactly as they are into a structured JSON format.

      DOCUMENT CONTENT START
      ${rawDocContent}
      DOCUMENT CONTENT END

      CRITICAL INSTRUCTIONS:
      1. **Verbatim Extraction**: For the 'summary' field, you MUST copy the text exactly as it appears in the document. Do not rewrite it. Do not shorten it. Do not change the tone. Do not fix grammar. Take it EXACTLY as it is.
      2. **No New Content**: Do not create your own news items. Only use what is in the document.
      3. **Headings**: Extract the heading/title for each item.
      4. **Dates**: If a date is mentioned in the text, use it. If no date is found, use the Google Search tool to find the real date of the event mentioned.
      5. **Categories**: Assign the most appropriate category: Politics, Sports, Technology, AI, Business, Entertainment, Science, General.

      **OUTPUT FORMAT**:
      Return a STRICT JSON string. No Markdown.
      {
        "items": [
          {
            "heading": "string",
            "summary": "string",
            "category": "string",
            "date": "string"
          }
        ]
      }
    `;

    // Note: We cannot use responseSchema or responseMimeType: "application/json" when using tools: [{googleSearch: {}}]
    // We must rely on the prompt to get JSON string and parse it manually.
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    // Clean and parse JSON
    // The model might return text + JSON, so we find the JSON object.
    const jsonStart = text.indexOf('{');
    const jsonEnd = text.lastIndexOf('}');
    
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error("Failed to generate valid JSON structure");
    }

    const jsonString = text.substring(jsonStart, jsonEnd + 1);
    const data = JSON.parse(jsonString) as { items: Omit<NewsItem, 'id'>[] };
    
    // Add IDs for React rendering
    const itemsWithIds = data.items.map((item, index) => ({
      ...item,
      id: `news-${Date.now()}-${index}`,
    }));

    return {
      items: itemsWithIds,
    };

  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};

export const generateNewsAudio = async (text: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: TTS_MODEL_NAME,
      contents: {
        parts: [{ text: text }]
      },
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("No audio content generated");
    }
    return base64Audio;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    throw error;
  }
};