import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, TrendingUp, Star, Trash2, Bell, RefreshCw, AlertTriangle } from 'lucide-react';
import { watchlistService, WatchlistItem } from '../services/watchlistService';
import { stockService } from '../services/stockService';

interface MarketAlert {
  symbol: string;
  price: number;
  recommendation: 'BUY' | 'SELL' | 'HOLD';
  changePercent?: number;
}

export const Home = () => {
  const [symbol, setSymbol] = useState('');
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [alerts, setAlerts] = useState<Record<string, MarketAlert>>({});
  const [scanning, setScanning] = useState(false);
  const navigate = useNavigate();
  
  useEffect(() => {
    const list = watchlistService.getWatchlist();
    setWatchlist(list);
    if (list.length > 0) {
      scanMarket(list);
    }
  }, []);

  const scanMarket = async (list: WatchlistItem[]) => {
    setScanning(true);
    const newAlerts: Record<string, MarketAlert> = {};
    
    // Process in sequence to avoid rate limiting
    for (const item of list) {
      try {
        // Use a simpler check if possible, but we need analysis for recommendation
        const data = await stockService.getStockData(item.symbol);
        newAlerts[item.symbol] = {
          symbol: item.symbol,
          price: data.currentPrice,
          recommendation: data.recommendation
        };
      } catch (e) {
        console.error(`Failed to scan ${item.symbol}`, e);
      }
    }
    setAlerts(newAlerts);
    setScanning(false);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (symbol) {
      navigate(`/analysis/${symbol}`);
    }
  };

  const handleRemove = (e: React.MouseEvent, s: string) => {
    e.stopPropagation();
    watchlistService.removeFromWatchlist(s);
    const updatedList = watchlistService.getWatchlist();
    setWatchlist(updatedList);
    // Remove alert for this item
    const nextAlerts = { ...alerts };
    delete nextAlerts[s];
    setAlerts(nextAlerts);
  };

  const getSignalBadge = (rec: string) => {
    if (rec === 'BUY') return <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/50">买入信号</span>;
    if (rec === 'SELL') return <span className="px-2 py-0.5 rounded text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/50">卖出信号</span>;
    return null;
  };

  const activeAlerts = Object.values(alerts).filter(a => a.recommendation !== 'HOLD');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex flex-col items-center justify-center p-4 text-white">
      <div className="w-full max-w-3xl text-center space-y-8">
        
        {/* Header Section */}
        <div className="flex justify-center mb-6">
          <div className="p-4 bg-blue-500/20 rounded-full animate-float">
            <TrendingUp size={64} className="text-blue-400" />
          </div>
        </div>
        
        <h1 className="text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
          AI 智能股票分析师
        </h1>
        
        <p className="text-xl text-slate-300 max-w-2xl mx-auto">
          基于高级算法的智能市场分析。
          通过分析近3年历史数据，为您提供即时买卖建议。
        </p>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="relative max-w-xl mx-auto mt-12 group z-10">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="h-6 w-6 text-slate-400 group-focus-within:text-blue-400 transition-colors" />
          </div>
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            placeholder="请输入股票代码或名称 (如: 茅台, 600519)"
            className="w-full pl-12 pr-4 py-4 bg-slate-800/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-lg placeholder-slate-500 backdrop-blur-sm transition-all shadow-lg"
          />
          <button 
            type="submit" 
            className="absolute right-2 top-2 bottom-2 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold transition-colors shadow-lg hover:shadow-blue-500/25"
          >
            开始分析
          </button>
        </form>

        {/* Alert Banner */}
        {activeAlerts.length > 0 && (
          <div className="max-w-xl mx-auto mt-6 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 flex items-start gap-3 text-left animate-fade-in">
            <AlertTriangle className="text-amber-500 shrink-0 mt-0.5" size={18} />
            <div>
              <h4 className="font-bold text-amber-500 text-sm">市场预警</h4>
              <p className="text-xs text-slate-300 mt-1">
                检测到 {activeAlerts.length} 个关注股票出现交易信号：
                {activeAlerts.map(a => (
                  <span key={a.symbol} className="ml-1 inline-flex items-center">
                    {a.symbol} ({a.recommendation === 'BUY' ? '买入' : '卖出'})
                  </span>
                ))}
              </p>
            </div>
          </div>
        )}

        {/* Watchlist Section */}
        {watchlist.length > 0 && (
          <div className="max-w-xl mx-auto mt-8">
            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="text-left text-slate-400 text-sm font-semibold flex items-center gap-2">
                <Star size={16} className="text-yellow-500" fill="currentColor" />
                我的收藏
              </h3>
              <button 
                onClick={() => scanMarket(watchlist)}
                disabled={scanning}
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw size={12} className={scanning ? "animate-spin" : ""} />
                {scanning ? '扫描中...' : '刷新行情'}
              </button>
            </div>
            
            <div className="grid grid-cols-1 gap-2">
              {watchlist.map((item) => {
                const alert = alerts[item.symbol];
                return (
                  <div 
                    key={item.symbol}
                    onClick={() => navigate(`/analysis/${item.symbol}`)}
                    className="flex items-center justify-between p-3 bg-slate-800/40 border border-slate-700/50 rounded-lg hover:bg-slate-800 hover:border-blue-500/50 transition cursor-pointer group relative overflow-hidden"
                  >
                    <div className="flex items-center gap-3 z-10">
                      <span className="font-mono text-blue-400 w-16">{item.symbol}</span>
                      <span className="font-medium text-slate-200">{item.name}</span>
                      {alert && getSignalBadge(alert.recommendation)}
                    </div>
                    
                    <div className="flex items-center gap-4 z-10">
                      {alert ? (
                        <div className="text-right">
                          <div className="font-mono font-semibold">¥{alert.price.toFixed(2)}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600">--</span>
                      )}
                      
                      <button
                        onClick={(e) => handleRemove(e, item.symbol)}
                        className="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded-full transition opacity-0 group-hover:opacity-100"
                        title="取消收藏"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {/* Background Alert Highlight */}
                    {alert && alert.recommendation === 'BUY' && (
                      <div className="absolute inset-0 bg-emerald-500/5 pointer-events-none" />
                    )}
                    {alert && alert.recommendation === 'SELL' && (
                      <div className="absolute inset-0 bg-red-500/5 pointer-events-none" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-8 flex justify-center gap-4 text-sm text-slate-400">
          <span>热门搜索:</span>
          {['贵州茅台', '宁德时代', '比亚迪', '招商银行'].map(s => (
            <button 
              key={s}
              onClick={() => navigate(`/analysis/${s}`)}
              className="hover:text-blue-400 underline underline-offset-4 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
