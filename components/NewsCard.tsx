import React, { useState, useRef, useEffect } from 'react';
import { Heart, Share2, Calendar, MessageCircle, Volume2, Loader2, Square, Tag } from 'lucide-react';
import { NewsItem } from '../types';
import { Button } from './Button';
import { generateNewsAudio } from '../services/geminiService';
import { decodeAudioData } from '../utils/audio';
import { shareToWhatsApp } from '../utils/share';

interface NewsCardProps {
  item: NewsItem;
  isLiked: boolean;
  onToggleLike: (item: NewsItem) => void;
  hideShare?: boolean;
}

export const NewsCard: React.FC<NewsCardProps> = ({ item, isLiked, onToggleLike, hideShare = false }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    // Cleanup audio on unmount
    return () => {
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const handlePlayAudio = async () => {
    // Stop if currently playing
    if (isPlaying) {
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
        sourceNodeRef.current = null;
      }
      setIsPlaying(false);
      return;
    }

    try {
      setIsAudioLoading(true);

      // Initialize AudioContext if needed
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      // Resume context if suspended (browser autoplay policy)
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      // Fetch and Decode if not cached
      if (!audioBufferRef.current) {
        const base64Audio = await generateNewsAudio(item.summary);
        audioBufferRef.current = await decodeAudioData(base64Audio, audioContextRef.current);
      }

      // Create Source
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBufferRef.current;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => {
        setIsPlaying(false);
        sourceNodeRef.current = null;
      };

      source.start();
      sourceNodeRef.current = source;
      setIsPlaying(true);

    } catch (error) {
      console.error("Failed to play audio:", error);
      alert("Could not generate speech for this summary. Please try again.");
    } finally {
      setIsAudioLoading(false);
    }
  };
  
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: item.heading,
          text: item.summary,
        });
      } catch (err) {
        console.debug("Share cancelled");
      }
    } else {
      // Fallback for desktop
      try {
        await navigator.clipboard.writeText(`${item.heading}\n\n${item.summary}`);
        alert("Summary copied to clipboard!");
      } catch (err) {
        console.error("Failed to copy", err);
      }
    }
  };

  return (
    <article className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm dark:shadow-none overflow-hidden transition-all">
      <div className="p-6 sm:p-8 grid grid-cols-1 gap-6 sm:gap-8">
        
        {/* Header Grid: Title, Meta, Audio */}
        <header className="grid gap-4">
          <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-4">
            
            {/* Meta Data */}
            <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
                <Calendar className="w-3.5 h-3.5" />
                <span>{item.date}</span>
              </div>
              <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-full">
                <Tag className="w-3.5 h-3.5" />
                <span>{item.category}</span>
              </div>
            </div>

            {/* Audio Control */}
            <Button 
              variant="secondary" 
              onClick={handlePlayAudio} 
              disabled={isAudioLoading}
              className={`w-full sm:w-auto justify-center text-xs sm:text-sm py-1.5 px-3 ${isPlaying ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10' : ''}`}
            >
              {isAudioLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>{isAudioLoading ? "Generating..." : isPlaying ? "Stop Listening" : "Listen to Summary"}</span>
            </Button>
          </div>

          <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
            {item.heading}
          </h3>
        </header>
        
        {/* Content Body */}
        <div className="prose dark:prose-invert max-w-none">
          <p className="text-slate-700 dark:text-slate-300 text-lg leading-relaxed whitespace-pre-line">
            {item.summary}
          </p>
        </div>
        
        {/* Actions Footer: Responsive Grid */}
        <footer className="border-t border-slate-100 dark:border-slate-800 pt-6">
          <div className="grid grid-cols-2 sm:flex sm:flex-row items-center gap-3">
            
            {/* Like Button: Full width on mobile for prominence, auto on desktop */}
            <Button 
              variant="icon" 
              onClick={() => onToggleLike(item)}
              className={`col-span-2 sm:col-span-1 sm:w-auto justify-center sm:justify-start w-full ${isLiked ? "!text-red-500 !bg-red-50 dark:!bg-red-500/10" : "bg-slate-50 dark:bg-slate-800"}`}
              aria-label={isLiked ? "Unlike" : "Like"}
            >
              <Heart className={`w-5 h-5 ${isLiked ? "fill-current" : ""}`} />
              <span className="text-sm ml-2 font-medium">{isLiked ? "Liked" : "Like Story"}</span>
            </Button>
            
            {!hideShare && (
              <>
                <Button 
                  variant="icon" 
                  onClick={() => shareToWhatsApp(item)} 
                  aria-label="Share on WhatsApp"
                  className="col-span-1 sm:w-auto justify-center hover:text-green-600 dark:hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-500/10 bg-slate-50 dark:bg-slate-800"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span className="text-sm ml-2">WhatsApp</span>
                </Button>

                <Button 
                  variant="icon" 
                  onClick={handleShare} 
                  aria-label="Share"
                  className="col-span-1 sm:w-auto justify-center bg-slate-50 dark:bg-slate-800"
                >
                  <Share2 className="w-5 h-5" />
                  <span className="text-sm ml-2">Share</span>
                </Button>
              </>
            )}
          </div>
        </footer>

      </div>
    </article>
  );
};