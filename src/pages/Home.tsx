import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, TrendingUp } from 'lucide-react';

export const Home = () => {
  const [symbol, setSymbol] = useState('');
  const navigate = useNavigate();
  
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (symbol) {
      navigate(`/analysis/${symbol}`);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex flex-col items-center justify-center p-4 text-white">
      <div className="w-full max-w-3xl text-center space-y-8">
        <div className="flex justify-center mb-6">
          <div className="p-4 bg-blue-500/20 rounded-full">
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

        <form onSubmit={handleSearch} className="relative max-w-xl mx-auto mt-12 group">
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
