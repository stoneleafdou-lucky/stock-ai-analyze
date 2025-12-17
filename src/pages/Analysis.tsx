import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { ArrowLeft, TrendingUp, TrendingDown, Activity, AlertCircle, Download, Star, BrainCircuit } from 'lucide-react';
import { watchlistService } from '../services/watchlistService';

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
  forecast?: StockData[];
  forecastReason?: string;
}

import { stockService } from '../services/stockService';

export const Analysis = () => {
  const { symbol } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusLog, setStatusLog] = useState<string[]>(['准备分析数据...']);
  const [isWatchlisted, setIsWatchlisted] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!symbol) return;
        
        // Check watchlist status
        setIsWatchlisted(watchlistService.isInWatchlist(symbol));

        setStatusLog(prev => [...prev, `正在尝试连接数据源: ${symbol}`]);
        
        // This log is just for UI feedback, the service handles the logic
        const result = await stockService.getStockData(symbol, (msg) => {
          setStatusLog(prev => [...prev, msg]);
        });
        
        setStatusLog(prev => [...prev, '数据获取成功，正在生成分析报告...']);
        setData(result);
      } catch (err) {
        setStatusLog(prev => [...prev, `错误: ${err instanceof Error ? err.message : '未知错误'}`]);
        setError('加载股票分析失败，请重试。');
      } finally {
        setLoading(false);
      }
    };

    if (symbol) fetchData();
  }, [symbol]);

  const toggleWatchlist = () => {
    if (!data) return;
    if (isWatchlisted) {
      watchlistService.removeFromWatchlist(data.symbol);
      setIsWatchlisted(false);
    } else {
      watchlistService.addToWatchlist({
        symbol: data.symbol,
        name: data.name || data.symbol
      });
      setIsWatchlisted(true);
    }
  };

  const handleDownload = () => {
    if (!data || !data.history) return;

    // CSV Header
    const headers = ['日期,开盘价,最高价,最低价,收盘价,成交量'];
    
    // CSV Rows
    const rows = data.history.map(item => 
      `${item.date},${item.open},${item.high},${item.low},${item.close},${item.volume}`
    );

    // Combine
    const csvContent = headers.concat(rows).join('\n');
    
    // Create Blob
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' }); // Add BOM for Excel compatibility
    const url = URL.createObjectURL(blob);
    
    // Trigger Download
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.symbol}_${data.name || 'stock'}_history.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-4 max-w-md w-full px-6">
          <Activity className="animate-spin text-blue-500" size={48} />
          <p className="text-xl font-medium animate-pulse">正在分析市场数据...</p>
          <div className="w-full bg-slate-800 rounded-lg p-4 font-mono text-xs text-slate-400 h-32 overflow-y-auto border border-slate-700">
            {statusLog.map((log, i) => (
              <div key={i} className="mb-1 border-b border-slate-700/50 pb-1 last:border-0 last:pb-0">
                <span className="text-blue-500 mr-2">[{new Date().toLocaleTimeString()}]</span>
                {log}
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-500 mt-2">提示：如果长时间加载，请检查网络连接或刷新页面</p>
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

  // Prepare chart data with forecast
  const chartData = [...data.history];
  if (data.forecast) {
    // Add a gap or connect? Connect.
    // The first point of forecast should ideally match the last point of history or follow it.
    // Our forecast array starts day after last history.
    data.forecast.forEach(item => {
      chartData.push({
        ...item,
        isForecast: true
      } as any);
    });
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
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
                <button 
                  onClick={toggleWatchlist}
                  className="ml-2 p-1 hover:bg-slate-800 rounded-full transition focus:outline-none"
                  title={isWatchlisted ? "取消收藏" : "加入收藏"}
                >
                  <Star 
                    size={24} 
                    className={isWatchlisted ? "text-yellow-500 fill-yellow-500" : "text-slate-600"} 
                  />
                </button>
              </h1>
              <p className="text-slate-400 text-sm">AI 实时智能分析 (代码: {data.symbol})</p>
            </div>
          </div>
          
          <button 
            onClick={handleDownload}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition border border-slate-700 text-slate-200"
          >
            <Download size={18} />
            保存历史数据
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-800 rounded-2xl p-6 shadow-xl border border-slate-700">
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                <Activity size={20} className="text-blue-400" />
                价格走势 & AI 预测 (近3年 + 未来2周)
              </h3>
              <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorForecast" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="date" 
                      tick={{fill: '#94a3b8'}} 
                      tickFormatter={(str) => {
                        const d = new Date(str);
                        return `${d.getFullYear()}/${d.getMonth()+1}`;
                      }}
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
                      labelFormatter={(label) => new Date(label).toLocaleDateString()}
                      formatter={(value: any, name: any, props: any) => {
                        if (props.payload.isForecast) return [`¥${Number(value).toFixed(2)}`, 'AI 预测'];
                        return [`¥${Number(value).toFixed(2)}`, '历史收盘'];
                      }}
                    />
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
                    <ReferenceLine x={data.history[data.history.length-1].date} stroke="#a855f7" strokeDasharray="3 3" label={{ value: "预测开始", position: 'insideTopLeft', fill: '#a855f7' }} />
                    <Area 
                      type="monotone" 
                      dataKey="close" 
                      stroke="#3b82f6" 
                      fillOpacity={1} 
                      fill="url(#colorPrice)"
                      isAnimationActive={false}
                    />
                    {/* We can't easily switch color in one Area. 
                        Usually we need two series, but data structure is one array.
                        Recharts trick: render forecast as separate Area if we split data, 
                        or use `connectNulls` with separate keys.
                        Let's try a simple approach: Just one line, but different color? 
                        Recharts doesn't support changing line color mid-way easily without split data.
                        Let's just use one color for simplicity, or split data.
                    */}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Forecast Reason Card */}
            {data.forecastReason && (
              <div className="bg-slate-800 rounded-2xl p-6 shadow-xl border border-purple-500/30 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <BrainCircuit size={120} className="text-purple-500" />
                </div>
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-purple-400">
                  <BrainCircuit size={20} />
                  AI 趋势预判 (未来14天)
                </h3>
                <p className="text-slate-200 leading-relaxed relative z-10">
                  {data.forecastReason}
                </p>
              </div>
            )}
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
