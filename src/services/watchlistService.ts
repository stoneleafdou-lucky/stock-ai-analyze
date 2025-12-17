export interface WatchlistItem {
  symbol: string;
  name: string;
  addedAt: number;
}

const STORAGE_KEY = 'stock_watchlist';

export const watchlistService = {
  getWatchlist(): WatchlistItem[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  },

  addToWatchlist(item: Omit<WatchlistItem, 'addedAt'>) {
    const list = this.getWatchlist();
    if (list.some(i => i.symbol === item.symbol)) return;
    
    const newList = [{ ...item, addedAt: Date.now() }, ...list];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
  },

  removeFromWatchlist(symbol: string) {
    const list = this.getWatchlist();
    const newList = list.filter(i => i.symbol !== symbol);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
  },

  isInWatchlist(symbol: string): boolean {
    const list = this.getWatchlist();
    return list.some(i => i.symbol === symbol);
  }
};
