import axios from 'axios';

interface StockData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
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

// JSONP Helper
function jsonp(url: string, callbackName: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    
    // Define global callback
    (window as any)[callbackName] = (data: any) => {
      delete (window as any)[callbackName];
      document.body.removeChild(script);
      resolve(data);
    };

    script.onerror = () => {
      delete (window as any)[callbackName];
      document.body.removeChild(script);
      reject(new Error(`JSONP request failed for ${url}`));
    };

    document.body.appendChild(script);

    // Timeout
    setTimeout(() => {
      if ((window as any)[callbackName]) {
        delete (window as any)[callbackName];
        if (script.parentNode) document.body.removeChild(script);
        reject(new Error(`JSONP request timeout for ${url}`));
      }
    }, 10000); // 10s timeout
  });
}

// Manual JSONP for variable assignment scripts (Sina style)
function loadScriptVariable(url: string, varName: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;

    script.onload = () => {
      if ((window as any)[varName]) {
        const data = (window as any)[varName];
        document.body.removeChild(script);
        resolve(data);
      } else {
        document.body.removeChild(script);
        resolve(null);
      }
    };

    script.onerror = () => {
      document.body.removeChild(script);
      reject(new Error(`Script load failed for ${url}`));
    };

    document.body.appendChild(script);

    // Timeout
    setTimeout(() => {
      if (script.parentNode) document.body.removeChild(script);
      reject(new Error(`Script load timeout for ${url}`));
    }, 10000); // 10s timeout
  });
}

// Helper to decode GBK
function decodeGBK(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('gbk').decode(buffer);
  } catch (e) {
    console.error('GBK decode error, falling back to utf-8', e);
    return new TextDecoder('utf-8').decode(buffer);
  }
}

export const stockService = {
  async resolveSymbol(query: string, onLog?: (msg: string) => void): Promise<{ code: string; name: string; type: string } | null> {
    try {
      if (onLog) onLog(`正在解析代码: ${query}`);

      // Fast Path Heuristic for pure numeric codes
      if (/^\d{6}$/.test(query)) {
        let prefix = '';
        if (query.startsWith('6')) prefix = 'sh';
        else if (query.startsWith('0') || query.startsWith('3')) prefix = 'sz';
        else if (query.startsWith('4') || query.startsWith('8')) prefix = 'bj';
        
        if (prefix) {
            if (onLog) onLog(`快速匹配: 识别为 ${prefix}${query}，跳过网络查询`);
            return { code: `${prefix}${query}`, name: query, type: 'stock' };
        }
      }
      
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        // Add timestamp to prevent caching
        const callbackName = `suggestdata_${Date.now()}`;
        // Use https protocol explicitly
        script.src = `https://suggest3.sinajs.cn/suggest/type=&key=${encodeURIComponent(query)}&name=${callbackName}`;

        // Timeout for suggest API
        const timeoutId = setTimeout(() => {
           if ((window as any)[callbackName]) delete (window as any)[callbackName];
           if (script.parentNode) document.body.removeChild(script);
           // Resolve null on timeout to allow UI to handle "not found" gracefully instead of crashing
           if (onLog) onLog(`解析超时，尝试直接搜索...`);
           resolve(null); 
        }, 5000);

        script.onload = () => {
          clearTimeout(timeoutId);
          const dataStr = (window as any)[callbackName];
          if (dataStr) {
             // Parse: "茅台,11,600519,sh600519,贵州茅台,gzmt,..."
             const items = dataStr.split(';');
             if (items.length > 0 && items[0]) {
               const parts = items[0].split(',');
               if (parts.length >= 4) {
                 const codeWithPrefix = parts[3];
                 const name = parts[4];
                 const type = parts[1];
                 document.body.removeChild(script);
                 delete (window as any)[callbackName];
                 resolve({ code: codeWithPrefix, name, type });
                 return;
               }
             }
          }
          document.body.removeChild(script);
          delete (window as any)[callbackName];
          resolve(null);
        };
        
        script.onerror = () => {
          document.body.removeChild(script);
          delete (window as any)[callbackName];
          // Fallback or fail silently
          if (onLog) onLog(`解析接口报错，忽略`);
          resolve(null);
        };
        
        document.body.appendChild(script);
      });

    } catch (error) {
      console.error('Error resolving symbol:', error);
      if (onLog) onLog(`解析异常: ${error}`);
      return null;
    }
  },

  async fetchHistory(code: string, onLog?: (msg: string) => void): Promise<{ history: StockData[], name?: string }> {
    if (code.startsWith('sh') || code.startsWith('sz')) {
      return this.fetchAShareHistory(code, onLog);
    } else if (code.startsWith('gb_')) {
      const symbol = code.replace('gb_', '').toLowerCase();
      const hist = await this.fetchUSStockHistory(symbol);
      return { history: hist };
    } else {
      return this.fetchAShareHistory(code, onLog);
    }
  },

  async fetchAShareHistory(code: string, onLog?: (msg: string) => void): Promise<{ history: StockData[], name?: string }> {
    if (onLog) onLog(`开始并行获取数据 (腾讯/新浪/东方财富)...`);

    // Helper: Wrap a promise to log success/failure but resolve only on success
    const fetchWrapper = async (name: string, promise: Promise<any>): Promise<any> => {
       try {
         const result = await promise;
         if (result && result.history && result.history.length > 0) {
            if (onLog) onLog(`${name} 数据获取成功!`);
            return result;
         }
         throw new Error('Empty data');
       } catch (e) {
         // if (onLog) onLog(`${name} 获取失败`); // Reduce noise
         throw e;
       }
    };

    // 1. Tencent Direct (Most reliable in China)
    const tencentTask = async () => {
        const tencentVarName = `kline_dayqfq_${code}_${Date.now()}`;
        const tencentUrl = `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?_var=${tencentVarName}&param=${code},day,,,320,qfq&r=${Math.random()}`;
        await loadScriptVariable(tencentUrl, tencentVarName);
        const tencentData = (window as any)[tencentVarName];
        delete (window as any)[tencentVarName];

        if (tencentData && tencentData.data && tencentData.data[code] && tencentData.data[code].day) {
            const dayData = tencentData.data[code].day;
            const history = dayData.map((item: any[]) => ({
                date: item[0],
                open: parseFloat(item[1]),
                close: parseFloat(item[2]),
                high: parseFloat(item[3]),
                low: parseFloat(item[4]),
                volume: parseFloat(item[5])
            }));
            return { history };
        }
        throw new Error('Tencent data invalid');
    };

    // 2. Sina Direct (Backup)
    const sinaTask = async () => {
        const varName = `_data_${code}_${Date.now()}`;
        const url = `https://quotes.sina.cn/cn/api/jsonp_v2.php/var%20${varName}=/CN_MarketDataService.getKLineData?symbol=${code}&scale=240&ma=no&datalen=800`;
        await loadScriptVariable(url, varName);
        const data = (window as any)[varName];
        delete (window as any)[varName];

        if (!Array.isArray(data)) throw new Error('Sina data invalid');
        
        const history = data.map((item: any) => ({
            date: item.day,
            open: parseFloat(item.open),
            high: parseFloat(item.high),
            low: parseFloat(item.low),
            close: parseFloat(item.close),
            volume: parseFloat(item.volume)
        }));
        return { history };
    };

    // 3. EastMoney Direct (Best data, but might be blocked by Referer)
    const eastMoneyDirectTask = async () => {
        const numericCode = code.replace(/^[a-z]+/, '');
        let secid = `0.${numericCode}`;
        if (code.startsWith('6') || code.includes('sh')) secid = `1.${numericCode}`;
        else if (code.startsWith('0') || code.startsWith('3') || code.includes('sz')) secid = `0.${numericCode}`;
        
        const cbName = `eastmoney_direct_${Date.now()}`;
        const targetUrl = `https://push2his.eastmoney.com/api/qt/stock/kline/get?fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56&klt=101&fqt=1&secid=${secid}&cb=${cbName}&lmt=800&end=20500101`;
        
        const data = await jsonp(targetUrl, cbName);
        if (data && data.data && data.data.klines) {
             const history = data.data.klines.map((item: string) => {
                 const parts = item.split(',');
                 return {
                     date: parts[0],
                     open: parseFloat(parts[1]),
                     close: parseFloat(parts[2]),
                     high: parseFloat(parts[3]),
                     low: parseFloat(parts[4]),
                     volume: parseFloat(parts[5])
                 };
             });
             return { history, name: data.data.name };
        }
        throw new Error('EastMoney direct data invalid');
    };

    // 4. EastMoney Proxy (REMOVED: To keep the app 100% static and avoid Vercel Function cold starts/blocking)
    // The Direct task above is sufficient for domestic access.
    
    // Race them all!
    try {
        // Polyfill-like behavior: Race for first SUCCESS, not just first settlement.
        // Promise.any is supported in modern browsers (Safari 14+, Chrome 85+).
        // If the user has a very old browser, we might need a fallback, but let's assume standard modern mobile.
        const result = await Promise.any([
            fetchWrapper('腾讯财经', tencentTask()),
            fetchWrapper('新浪财经', sinaTask()),
            fetchWrapper('东方财富直连', eastMoneyDirectTask())
        ]);
        return result;
    } catch (aggregateError) {
        console.error('All data sources failed:', aggregateError);
        if (onLog) onLog('所有数据源均无法连接，请检查网络');
        return { history: [] };
    }
  },

  async fetchUSStockHistory(symbol: string): Promise<StockData[]> {
    try {
      // Sina US Stock API (JSONP)
      // https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/var%20_us_data=/US_MinKService.getDailyK?symbol=aapl
      const varName = `_us_data_${symbol}_${Date.now()}`;
      const url = `https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/var%20${varName}=/US_MinKService.getDailyK?symbol=${symbol}`;

      await loadScriptVariable(url, varName);
      const data = (window as any)[varName];
      
      // Cleanup
      delete (window as any)[varName];

      if (!Array.isArray(data)) return [];

      const history = data.map((item: any) => ({
        date: item.d,
        open: parseFloat(item.o),
        high: parseFloat(item.h),
        low: parseFloat(item.l),
        close: parseFloat(item.c),
        volume: parseFloat(item.v)
      }));

      return history.reverse();
    } catch (error) {
      console.error('Error fetching US stock history:', error);
      return [];
    }
  },

  async getStockData(query: string, onLog?: (msg: string) => void): Promise<AnalysisResult> {
    const stockInfo = await this.resolveSymbol(query, onLog);
    if (!stockInfo) {
      throw new Error(`未找到股票: ${query}`);
    }

    const { history, name } = await this.fetchHistory(stockInfo.code, onLog);
    
    if (history.length === 0) {
      throw new Error(`未找到 ${stockInfo.name} (${stockInfo.code}) 的历史数据`);
    }

    // Prefer name from history API (EastMoney) if available, otherwise use resolved name
    const displayName = (name && name !== stockInfo.code) ? name : stockInfo.name;

    const lastPrice = history[history.length - 1].close;
    
    const sma20 = calculateSMA(history, 20);
    const sma50 = calculateSMA(history, 50);

    let recommendation: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
    let confidence = 50;
    let reason = '';

    if (sma20 > sma50 && lastPrice > sma20) {
      recommendation = 'BUY';
      confidence = 80;
      reason = `检测到强劲的上涨趋势。${displayName} 当前价格高于20日均线 ($${sma20.toFixed(2)})，且20日均线高于50日均线 ($${sma50.toFixed(2)})。市场动能积极。`;
    } else if (sma20 < sma50 && lastPrice < sma20) {
      recommendation = 'SELL';
      confidence = 75;
      reason = `检测到下跌趋势。${displayName} 当前价格低于20日均线 ($${sma20.toFixed(2)})，且20日均线低于50日均线 ($${sma50.toFixed(2)})。市场动能消极。`;
    } else {
      recommendation = 'HOLD';
      confidence = 60;
      reason = `市场方向不明朗。${displayName} 信号混合。当前价格 $${lastPrice.toFixed(2)}，20日均线 $${sma20.toFixed(2)}，50日均线 $${sma50.toFixed(2)}。建议等待更明确的突破信号。`;
    }

    const rsi = calculateRSI(history, 14);
    if (rsi > 70) {
      reason += ` 警告: RSI 指标为 ${rsi.toFixed(1)} (超买区)。`;
      if (recommendation === 'BUY') confidence -= 10;
    } else if (rsi < 30) {
      reason += ` 提示: RSI 指标为 ${rsi.toFixed(1)} (超卖区)。`;
      if (recommendation === 'SELL') confidence -= 10;
    }

    // Forecast Logic
    const forecast = calculateForecast(history, 14);
    const forecastReason = generateForecastReason(history, forecast);

    return {
      symbol: stockInfo.code.toUpperCase(),
      name: displayName,
      currentPrice: Number(lastPrice.toFixed(2)),
      recommendation,
      confidence: Math.round(confidence),
      reason,
      history,
      forecast,
      forecastReason
    };
  }
};

function calculateSMA(data: StockData[], period: number): number {
  if (data.length < period) return 0;
  const slice = data.slice(-period);
  const sum = slice.reduce((acc, item) => acc + item.close, 0);
  return sum / period;
}

function calculateRSI(data: StockData[], period: number): number {
  if (data.length < period + 1) return 50;
  
  let gains = 0;
  let losses = 0;

  for (let i = data.length - period; i < data.length; i++) {
    const change = data[i].close - data[i - 1].close;
    if (change > 0) gains += change;
    else losses -= change;
  }

  if (losses === 0) return 100;
  
  const rs = gains / losses;
  return 100 - (100 / (1 + rs));
}

function calculateForecast(history: StockData[], days: number): StockData[] {
  if (history.length < 20) return [];

  // Simple Linear Regression on last 20 days
  const recent = history.slice(-20);
  const n = recent.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += recent[i].close;
    sumXY += i * recent[i].close;
    sumXX += i * i;
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const lastDate = new Date(recent[recent.length - 1].date);
  const forecast: StockData[] = [];

  for (let i = 1; i <= days; i++) {
    const nextDate = new Date(lastDate);
    nextDate.setDate(lastDate.getDate() + i);
    // Skip weekends roughly
    if (nextDate.getDay() === 0 || nextDate.getDay() === 6) continue;

    const predictedClose = intercept + slope * (n - 1 + i);
    const price = Math.max(0, predictedClose);
    
    forecast.push({
      date: nextDate.toISOString().split('T')[0],
      open: price,
      close: price,
      high: price,
      low: price,
      volume: 0
    });
  }
  return forecast;
}

function generateForecastReason(history: StockData[], forecast: StockData[]): string {
  if (forecast.length === 0) return '数据不足，无法预测。';
  const startPrice = history[history.length - 1].close;
  const endPrice = forecast[forecast.length - 1].close;
  const change = ((endPrice - startPrice) / startPrice) * 100;
  
  const trend = change > 0 ? '上涨' : change < 0 ? '下跌' : '平稳';
  return `基于过去20个交易日的线性回归模型，预计未来两周趋势${trend}，目标价约 ¥${endPrice.toFixed(2)} (变动幅度 ${change.toFixed(2)}%)。请注意：此预测仅供参考，不构成投资建议。`;
}
