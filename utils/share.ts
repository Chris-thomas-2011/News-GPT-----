import { NewsItem } from '../types';

export const shareToWhatsApp = (item: NewsItem, phoneNumber?: string) => {
  const text = `
📰 *NEWS GPT BRIEF*
━━━━━━━━━━━━━━━━━━━━━
*${item.heading.toUpperCase()}*
━━━━━━━━━━━━━━━━━━━━━

📅 *${item.date}*
🏷️ *${item.category}*

${item.summary}

━━━━━━━━━━━━━━━━━━━━━
🤖 _AI Summary by News GPT_
`.trim();

  // Strip non-numeric characters for the API (e.g. +1-555... -> 1555...)
  const cleanNumber = phoneNumber?.replace(/\D/g, '');
  // If a number is provided, target it directly. Otherwise, open the contact picker.
  const baseUrl = cleanNumber ? `https://wa.me/${cleanNumber}` : `https://wa.me/`;
  
  window.open(`${baseUrl}?text=${encodeURIComponent(text)}`, '_blank');
};