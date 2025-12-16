import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ArrowLeft, TrendingUp, TrendingDown, Activity, AlertCircle } from 'lucide-react';

interface StockData {
  date: string;
  close: number;
  open: number;
  high: number;
  low: number;
  volume: number;
}

interface AnalysisResult {
  symbol: string;
  name?: string;
  currentPrice: number;
  recommendation: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  reason: string;
  history: StockData[];
}

export const Analysis = () => {
  const { symbol } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`/api/stock/${symbol}`);
        if (!response.ok) throw new Error('Failed to fetch data');
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError('加载股票分析失败，请重试。');
      } finally {
        setLoading(false);
      }
    };

    if (symbol) fetchData();
  }, [symbol]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-4">
          <Activity className="animate-spin text-blue-500" size={48} />
          <p className="text-xl font-medium animate-pulse">正在分析市场数据...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="text-center space-y-4">
          <AlertCircle className="mx-auto text-red-500" size={48} />
          <h2 className="text-2xl font-bold">分析失败</h2>
          <p className="text-slate-400">{error}</p>
          <button 
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  const isBuy = data.recommendation === 'BUY';
  const isSell = data.recommendation === 'SELL';
  const color = isBuy ? '#10b981' : isSell ? '#ef4444' : '#f59e0b';
  const colorClass = isBuy ? 'text-emerald-500' : isSell ? 'text-red-500' : 'text-amber-500';
  const bgClass = isBuy ? 'bg-emerald-500/10' : isSell ? 'bg-red-500/10' : 'bg-amber-500/10';

  const recommendationText = {
    'BUY': '买入',
    'SELL': '卖出',
    'HOLD': '观望'
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => navigate('/')}
            className="p-2 hover:bg-slate-800 rounded-full transition"
          >
            <ArrowLeft />
          </button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              {data.name || data.symbol}
              <span className="text-2xl font-normal text-slate-400">¥{data.currentPrice.toFixed(2)}</span>
            </h1>
            <p className="text-slate-400 text-sm">AI 实时智能分析 (代码: {data.symbol})</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <div className="lg:col-span-2 bg-slate-800 rounded-2xl p-6 shadow-xl border border-slate-700">
            <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <Activity size={20} className="text-blue-400" />
              价格走势 (近3年)
            </h3>
            <div className="h-[400px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.history}>
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis 
                    dataKey="date" 
                    tick={{fill: '#94a3b8'}} 
                    tickFormatter={(str) => new Date(str).getFullYear().toString()}
                    minTickGap={50}
                  />
                  <YAxis 
                    domain={['auto', 'auto']} 
                    tick={{fill: '#94a3b8'}}
                    tickFormatter={(val) => `¥${val}`}
                  />
                  <Tooltip 
                    contentStyle={{backgroundColor: '#1e293b', borderColor: '#334155'}}
                    itemStyle={{color: '#fff'}}
                  />
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
                  <Area 
                    type="monotone" 
                    dataKey="close" 
                    stroke="#3b82f6" 
                    fillOpacity={1} 
                    fill="url(#colorPrice)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* AI Recommendation Card */}
          <div className="space-y-6">
            <div className={`rounded-2xl p-6 border ${bgClass} ${isBuy ? 'border-emerald-500/30' : isSell ? 'border-red-500/30' : 'border-amber-500/30'} h-full`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-200">AI 投资建议</h3>
                <span className={`px-3 py-1 rounded-full text-sm font-bold ${bgClass} ${colorClass} border border-current`}>
                  {recommendationText[data.recommendation]}
                </span>
              </div>
              
              <div className="flex items-center gap-4 mb-6">
                <div className={`p-4 rounded-full ${bgClass} ring-4 ring-opacity-20 ring-current`}>
                  {isBuy ? <TrendingUp size={32} className={colorClass} /> : 
                   isSell ? <TrendingDown size={32} className={colorClass} /> :
                   <Activity size={32} className={colorClass} />}
                </div>
                <div>
                  <div className="text-3xl font-bold">{data.confidence}%</div>
                  <div className="text-sm text-slate-400">AI 置信度</div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700/50">
                  <h4 className="text-sm font-medium text-slate-400 mb-2">分析摘要</h4>
                  <p className="text-slate-200 leading-relaxed">
                    {data.reason}
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-900/50 p-3 rounded-lg text-center">
                    <div className="text-xs text-slate-500">支撑位</div>
                    <div className="font-semibold text-emerald-400">
                      ¥{(data.currentPrice * 0.95).toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-slate-900/50 p-3 rounded-lg text-center">
                    <div className="text-xs text-slate-500">阻力位</div>
                    <div className="font-semibold text-red-400">
                      ¥{(data.currentPrice * 1.05).toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
