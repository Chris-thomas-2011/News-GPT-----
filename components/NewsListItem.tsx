import React from 'react';
import { ChevronRight, Calendar } from 'lucide-react';
import { NewsItem } from '../types';

interface NewsListItemProps {
  item: NewsItem;
  onClick: () => void;
}

export const NewsListItem: React.FC<NewsListItemProps> = ({ item, onClick }) => {
  const categoryColors: Record<string, string> = {
    Politics: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    Sports: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    Technology: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    AI: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    Business: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    Entertainment: "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300",
    Science: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
    General: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300",
  };

  const badgeClass = categoryColors[item.category] || categoryColors.General;

  return (
    <div 
      onClick={onClick}
      className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-blue-200 dark:hover:border-slate-700 transition-all cursor-pointer group flex items-center justify-between gap-4 shadow-sm dark:shadow-none"
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3 mb-2">
           <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ${badgeClass}`}>
             {item.category}
           </span>
           <span className="flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
             <Calendar className="w-3 h-3" />
             {item.date}
           </span>
        </div>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug mb-2">
          {item.heading}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
          {item.summary}
        </p>
      </div>
      
      <div className="flex flex-col sm:flex-row items-center gap-2 shrink-0 ml-2">
        <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-500 block" />
      </div>
    </div>
  );
};