import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FileText, Heart, RefreshCw, AlertCircle, Loader2, Sun, Moon, ArrowLeft, Play, Square, SkipBack, SkipForward, Volume2, Newspaper } from 'lucide-react';
import { fetchDocContent } from './services/docFetcher';
import { fetchAndSummarizeNews, generateNewsAudio } from './services/geminiService';
import { NewsItem, ViewState, Category } from './types';
import { NewsCard } from './components/NewsCard';
import { NewsListItem } from './components/NewsListItem';
import { Button } from './components/Button';
import { decodeAudioData } from './utils/audio';

const CATEGORIES: (Category | 'All')[] = ['All', 'Politics', 'Sports', 'Technology', 'AI', 'Business', 'Entertainment', 'Science', 'General'];

export default function App() {
  const [view, setView] = useState<ViewState>(ViewState.FEED);
  const [selectedItem, setSelectedItem] = useState<NewsItem | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  
  // Playlist State
  const [playlistStatus, setPlaylistStatus] = useState<'stopped' | 'loading' | 'playing'>('stopped');
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  // Initialize likedItems from localStorage
  const [likedItems, setLikedItems] = useState<NewsItem[]>(() => {
    const saved = localStorage.getItem('likedItems');
    return saved ? JSON.parse(saved) : [];
  });
  
  // Sync likedItems to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('likedItems', JSON.stringify(likedItems));
  }, [likedItems]);
  
  // Theme Management
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    // Check localStorage first for persisted preference
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      return savedTheme;
    }
    // Fallback to HTML class or default
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const loadNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedItem(null); // Reset selection on reload
    try {
      const rawContent = await fetchDocContent();
      const summarizedData = await fetchAndSummarizeNews(rawContent);
      setNewsItems(summarizedData.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial Load
  useEffect(() => {
    loadNews();
  }, [loadNews]);

  const toggleLike = (item: NewsItem) => {
    setLikedItems(prev => {
      const isAlreadyLiked = prev.some(i => i.heading === item.heading);
      if (isAlreadyLiked) {
        return prev.filter(i => i.heading !== item.heading);
      } else {
        return [...prev, item];
      }
    });
  };

  const isLiked = (item: NewsItem) => {
    return likedItems.some(i => i.heading === item.heading);
  };

  const handleViewChange = (newView: ViewState) => {
    setView(newView);
    setSelectedItem(null); // Reset detail view when switching tabs
    stopPlaylist(); // Stop audio if view changes
  };

  const handleBack = () => {
    setSelectedItem(null);
  };

  // Filter Logic
  const filteredNews = newsItems.filter(item => 
    selectedCategory === 'All' || item.category === selectedCategory
  );

  const filteredLiked = likedItems.filter(item => 
    selectedCategory === 'All' || item.category === selectedCategory
  );

  // --- Playlist Logic ---

  const stopPlaylist = () => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.stop();
      sourceNodeRef.current = null;
    }
    setPlaylistStatus('stopped');
  };
  
  const shouldContinueRef = useRef(false);

  const startPlaylist = () => {
    shouldContinueRef.current = true;
    playTrackRecursively(0);
  };

  const playTrackRecursively = async (index: number) => {
    const itemsToPlay = view === ViewState.FEED ? filteredNews : filteredLiked;
    if (!shouldContinueRef.current || index >= itemsToPlay.length || index < 0) {
      setPlaylistStatus('stopped');
      shouldContinueRef.current = false;
      return;
    }

    try {
      setPlaylistStatus('loading');
      setCurrentTrackIndex(index);

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }
      
      // Stop existing
      if (sourceNodeRef.current) {
        try { sourceNodeRef.current.stop(); } catch(e) {}
      }

      const item = itemsToPlay[index];
      const base64Audio = await generateNewsAudio(item.summary);
      const audioBuffer = await decodeAudioData(base64Audio, audioContextRef.current);

      if (!shouldContinueRef.current) return; // Check again after async fetch

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);

      source.onended = () => {
        if (shouldContinueRef.current) {
          playTrackRecursively(index + 1);
        }
      };

      source.start();
      sourceNodeRef.current = source;
      setPlaylistStatus('playing');

    } catch (e) {
      console.error("Playback error", e);
      if (shouldContinueRef.current) {
         playTrackRecursively(index + 1);
      }
    }
  };

  const stopPlaylistManual = () => {
    shouldContinueRef.current = false;
    stopPlaylist();
  };

  const handlePlaylistNext = () => {
    // Stop current, increment index, play
    // We need to restart the recursive chain at new index
    const nextIdx = currentTrackIndex + 1;
    shouldContinueRef.current = true; // Ensure allowed
    playTrackRecursively(nextIdx);
  };

  const handlePlaylistPrev = () => {
    const prevIdx = currentTrackIndex - 1;
    if (prevIdx >= 0) {
      shouldContinueRef.current = true;
      playTrackRecursively(prevIdx);
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-3xl mx-auto px-4 sm:px-6 py-8">
      
      {/* Header */}
      <header className="flex flex-col gap-6 mb-8 sticky top-0 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm pt-4 pb-2 z-10 border-b border-slate-200 dark:border-slate-800 transition-colors duration-300 -mx-4 sm:-mx-6 px-4 sm:px-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center justify-between w-full sm:w-auto">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-blue-500 to-purple-600 p-2 rounded-xl shadow-lg shadow-blue-600/20 flex items-center justify-center">
                 <Newspaper className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent">
                News GPT
              </h1>
            </div>
            
            {/* Mobile Controls */}
            <div className="flex items-center gap-2 sm:hidden">
              <Button variant="icon" onClick={toggleTheme} aria-label="Toggle theme">
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Desktop Controls */}
            <div className="hidden sm:flex items-center gap-2">
              <Button variant="icon" onClick={toggleTheme} aria-label="Toggle theme">
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
              <button
                onClick={() => handleViewChange(ViewState.FEED)}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                  view === ViewState.FEED 
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-white shadow-sm" 
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                <FileText className="w-4 h-4" />
                Feed
              </button>
              <button
                onClick={() => handleViewChange(ViewState.LIKED)}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                  view === ViewState.LIKED 
                    ? "bg-white dark:bg-slate-800 text-pink-500 dark:text-pink-400 shadow-sm" 
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                <Heart className={`w-4 h-4 ${view === ViewState.LIKED ? "fill-current" : ""}`} />
                Saved ({likedItems.length})
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Bar */}
        {!selectedItem && (
          <div className="flex overflow-x-auto pb-2 gap-2 no-scrollbar mask-fade-right">
            {CATEGORIES.map(category => (
              <button
                key={category}
                onClick={() => {
                   setSelectedCategory(category);
                   stopPlaylistManual(); // Stop playing if category changes to avoid confusion
                }}
                className={`
                  whitespace-nowrap px-3 py-1.5 rounded-full text-sm font-medium transition-colors
                  ${selectedCategory === category 
                    ? 'bg-blue-600 text-white dark:bg-blue-500 shadow-md shadow-blue-500/20' 
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }
                `}
              >
                {category}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-grow">
        
        {/* Detail View (Shared for both Feed and Liked) */}
        {selectedItem ? (
          <div>
            <Button variant="secondary" onClick={handleBack} className="mb-6 pl-3">
              <ArrowLeft className="w-4 h-4" />
              Back to List
            </Button>
            
            <NewsCard 
              item={selectedItem} 
              isLiked={isLiked(selectedItem)}
              onToggleLike={toggleLike}
              hideShare={view === ViewState.LIKED}
            />
          </div>
        ) : (
          /* List View */
          <>
            {view === ViewState.FEED && (
              <>
                {/* Controls Row: Title, Play All, Refresh */}
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-200">
                    Latest Updates
                  </h2>
                  
                  <div className="flex items-center gap-2">
                    {/* Playlist Controls */}
                    {newsItems.length > 0 && (
                      <div className="flex items-center bg-slate-100 dark:bg-slate-900 rounded-lg p-1 border border-slate-200 dark:border-slate-800 mr-2">
                         {playlistStatus === 'stopped' ? (
                            <Button 
                              variant="icon" 
                              onClick={startPlaylist} 
                              className="h-8 px-3 text-blue-600 dark:text-blue-400 hover:bg-white dark:hover:bg-slate-800"
                              title="Listen to All News"
                            >
                              <Play className="w-4 h-4 fill-current mr-2" />
                              <span className="text-xs font-bold">Listen All</span>
                            </Button>
                         ) : (
                           <>
                              <Button 
                                variant="icon" 
                                onClick={handlePlaylistPrev} 
                                disabled={currentTrackIndex <= 0}
                                className="h-8 w-8"
                                title="Previous"
                              >
                                <SkipBack className="w-4 h-4 fill-current" />
                              </Button>
                              
                              <Button 
                                variant="icon" 
                                onClick={stopPlaylistManual} 
                                className="h-8 w-8 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                title="Stop"
                              >
                                <Square className="w-4 h-4 fill-current" />
                              </Button>

                              <Button 
                                variant="icon" 
                                onClick={handlePlaylistNext} 
                                disabled={currentTrackIndex >= filteredNews.length - 1}
                                className="h-8 w-8"
                                title="Next"
                              >
                                <SkipForward className="w-4 h-4 fill-current" />
                              </Button>
                              
                              <div className="px-2 flex items-center gap-2 text-xs font-mono text-slate-500">
                                {playlistStatus === 'loading' ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Volume2 className="w-3 h-3 animate-pulse text-blue-500" />
                                )}
                                <span>{currentTrackIndex + 1}/{filteredNews.length}</span>
                              </div>
                           </>
                         )}
                      </div>
                    )}

                    <Button 
                      variant="secondary" 
                      onClick={loadNews} 
                      disabled={loading}
                      className="text-sm h-10"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                      {loading ? "Loading Docs..." : "Refresh"}
                    </Button>
                  </div>
                </div>

                {/* Error State */}
                {error && (
                  <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-4 mb-6 flex items-start gap-3 text-red-600 dark:text-red-400">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">Error loading news</p>
                      <p className="text-sm opacity-90">{error}</p>
                      <button onClick={loadNews} className="text-sm underline mt-2 hover:text-red-500 dark:hover:text-red-300">Try Again</button>
                    </div>
                  </div>
                )}

                {/* Loading State */}
                {loading && newsItems.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                    <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
                    <p>Fetching document...</p>
                    <p className="text-sm mt-1 opacity-80">Extracting Verbatim Content...</p>
                    <p className="text-xs mt-2 opacity-60">Using Gemini 2.5 Flash</p>
                  </div>
                )}

                {/* News List (Headings Only) */}
                <div className="space-y-3">
                  {filteredNews.map((item, index) => (
                    <div key={item.id} className={`transition-opacity duration-300 ${playlistStatus !== 'stopped' && currentTrackIndex !== index ? 'opacity-50' : 'opacity-100'}`}>
                      <NewsListItem 
                        item={item} 
                        onClick={() => setSelectedItem(item)}
                      />
                    </div>
                  ))}
                  
                  {!loading && !error && filteredNews.length === 0 && newsItems.length > 0 && (
                    <div className="text-center py-12 text-slate-500">
                       <p>No news in this category.</p>
                    </div>
                  )}

                  {!loading && !error && newsItems.length === 0 && (
                    <div className="text-center py-12 text-slate-500 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-200 dark:border-slate-800 border-dashed">
                      <p>No news items found.</p>
                    </div>
                  )}
                </div>
              </>
            )}

            {view === ViewState.LIKED && (
              <>
                <div className="mb-6">
                  <h2 className="text-xl font-semibold text-pink-500 dark:text-pink-400 flex items-center gap-2">
                    <Heart className="fill-current w-5 h-5" />
                    Liked News
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                    Your personal collection of saved stories.
                  </p>
                </div>

                {likedItems.length === 0 ? (
                  <div className="text-center py-20 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-200 dark:border-slate-800 border-dashed">
                    <Heart className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                    <p className="text-slate-500 dark:text-slate-400 font-medium">No liked stories yet</p>
                    <p className="text-slate-500 dark:text-slate-500 text-sm mt-1">Go to the feed and heart the stories you like!</p>
                    <Button variant="secondary" className="mt-4 mx-auto" onClick={() => handleViewChange(ViewState.FEED)}>
                      Go to Feed
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredLiked.map((item, idx) => (
                      <NewsListItem 
                        key={`${item.id}-${idx}`}
                        item={item} 
                        onClick={() => setSelectedItem(item)}
                      />
                    ))}
                    {filteredLiked.length === 0 && likedItems.length > 0 && (
                        <div className="text-center py-12 text-slate-500">
                            <p>No liked news in this category.</p>
                        </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      {!selectedItem && (
        <footer className="mt-12 py-6 text-center text-slate-400 dark:text-slate-600 text-xs border-t border-slate-200 dark:border-slate-900 transition-colors">
          <p>Powered by Google Gemini 2.5 Flash</p>
        </footer>
      )}
    </div>
  );
}