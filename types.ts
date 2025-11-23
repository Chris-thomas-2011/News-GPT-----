export type Category = 'Politics' | 'Sports' | 'Technology' | 'AI' | 'Business' | 'Entertainment' | 'Science' | 'General';

export interface NewsItem {
  heading: string;
  summary: string;
  category: Category;
  date: string; // Specific date verified by Google Search
  id: string;
}

export interface NewsResponse {
  items: NewsItem[];
}

export enum ViewState {
  FEED = 'FEED',
  LIKED = 'LIKED',
}