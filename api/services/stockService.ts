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
  async resolveSymbol(query: string): Promise<{ code: string; name: string; type: string } | null> {
    try {
      // Use Sina Suggest API
      const url = `http://suggest3.sinajs.cn/suggest/type=&key=${encodeURIComponent(query)}&name=suggestdata`;
      const response = await axios.get(url, { responseType: 'arraybuffer' });
      const script = decodeGBK(response.data);
      
      // Parse: var suggestdata="茅台,11,600519,sh600519,贵州茅台,gzmt,..."
      const match = script.match(/var suggestdata="([^"]*)"/);
      if (!match || !match[1]) return null;

      const items = match[1].split(';');
      if (items.length === 0 || !items[0]) return null;

      // Take the first match
      // Format: match_string, type, code, code_with_prefix, name, pinyin, ...
      // Example: 茅台,11,600519,sh600519,贵州茅台,gzmt
      const parts = items[0].split(',');
      if (parts.length < 4) return null;

      const codeWithPrefix = parts[3];
      const name = parts[4];
      const type = parts[1]; // 11 is A-share usually

      return { code: codeWithPrefix, name, type };
    } catch (error) {
      console.error('Error resolving symbol:', error);
      return null;
    }
  },

  async fetchHistory(code: string): Promise<StockData[]> {
    // Determine market type by prefix
    // sh/sz: A-share
    // gb_: US share
    // hk: HK share (not fully supported yet in this implementation but can be added)
    
    if (code.startsWith('sh') || code.startsWith('sz')) {
      return this.fetchAShareHistory(code);
    } else if (code.startsWith('gb_')) {
      // US Stock
      // The symbol for US API is usually the part after 'gb_' in lowercase
      const symbol = code.replace('gb_', '').toLowerCase();
      return this.fetchUSStockHistory(symbol);
    } else {
      // Default to A-share attempt or return empty
      return this.fetchAShareHistory(code);
    }
  },

  async fetchAShareHistory(code: string): Promise<StockData[]> {
    try {
      // 3 years ~ 750 trading days. Let's ask for 800.
      const url = `http://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=${code}&scale=240&ma=no&datalen=800`;
      const response = await axios.get(url);
      const data = response.data;

      if (!Array.isArray(data)) {
        console.error('Invalid data format from Sina:', data);
        return [];
      }

      // Sina returns: { day: "2023-01-01", open: "10.00", ... }
      return data.map((item: any) => ({
        date: item.day,
        open: parseFloat(item.open),
        high: parseFloat(item.high),
        low: parseFloat(item.low),
        close: parseFloat(item.close),
        volume: parseFloat(item.volume)
      }));
    } catch (error) {
      console.error('Error fetching A-share history:', error);
      return [];
    }
  },

  async fetchUSStockHistory(symbol: string): Promise<StockData[]> {
    try {
      // Sina US Stock API (JSONP)
      // https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/var%20t1=/US_MinKService.getDailyK?symbol=aapl
      const url = `https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/var%20_us_data=/US_MinKService.getDailyK?symbol=${symbol}`;
      const response = await axios.get(url);
      const script = response.data as string;
      
      // Parse JSONP: /*<script>*/var _us_data=[{d:"...", ...}];
      // Remove variable assignment
      const jsonStr = script.replace(/.*var _us_data=/, '').replace(/;$/, '');
      const data = JSON.parse(jsonStr);

      if (!Array.isArray(data)) return [];

      // Sort by date ascending (Sina US API usually returns descending? Need to check. Actually usually it's descending)
      // Let's sort just in case.
      // US API format: { d: "2023-01-01", o: "10.00", h: "...", l: "...", c: "...", v: "..." }
      
      const history = data.map((item: any) => ({
        date: item.d,
        open: parseFloat(item.o),
        high: parseFloat(item.h),
        low: parseFloat(item.l),
        close: parseFloat(item.c),
        volume: parseFloat(item.v)
      }));

      return history.reverse(); // US API usually returns newest first, we want oldest first for analysis
    } catch (error) {
      console.error('Error fetching US stock history:', error);
      return [];
    }
  },

  async getStockData(query: string): Promise<AnalysisResult> {
    // 1. Resolve symbol
    const stockInfo = await this.resolveSymbol(query);
    if (!stockInfo) {
      throw new Error(`Stock not found: ${query}`);
    }

    // 2. Fetch history
    const history = await this.fetchHistory(stockInfo.code);
    
    if (history.length === 0) {
      throw new Error(`No historical data found for ${stockInfo.name} (${stockInfo.code})`);
    }

    // 3. Analysis Logic
    const lastPrice = history[history.length - 1].close;
    
    // Calculate 20-day SMA and 50-day SMA
    const sma20 = calculateSMA(history, 20);
    const sma50 = calculateSMA(history, 50);

    let recommendation: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
    let confidence = 50;
    let reason = '';

    // Advanced logic placeholder
    const trend = sma20 > sma50 ? 'Bullish' : 'Bearish';
    
    if (sma20 > sma50 && lastPrice > sma20) {
      recommendation = 'BUY';
      confidence = 80;
      reason = `检测到强劲的上涨趋势。${stockInfo.name} 当前价格高于20日均线 ($${sma20.toFixed(2)})，且20日均线高于50日均线 ($${sma50.toFixed(2)})。市场动能积极。`;
    } else if (sma20 < sma50 && lastPrice < sma20) {
      recommendation = 'SELL';
      confidence = 75;
      reason = `检测到下跌趋势。${stockInfo.name} 当前价格低于20日均线 ($${sma20.toFixed(2)})，且20日均线低于50日均线 ($${sma50.toFixed(2)})。市场动能消极。`;
    } else {
      recommendation = 'HOLD';
      confidence = 60;
      reason = `市场方向不明朗。${stockInfo.name} 信号混合。当前价格 $${lastPrice.toFixed(2)}，20日均线 $${sma20.toFixed(2)}，50日均线 $${sma50.toFixed(2)}。建议等待更明确的突破信号。`;
    }

    // RSI Calculation (Simplified)
    const rsi = calculateRSI(history, 14);
    if (rsi > 70) {
      reason += ` 警告: RSI 指标为 ${rsi.toFixed(1)} (超买区)。`;
      if (recommendation === 'BUY') confidence -= 10;
    } else if (rsi < 30) {
      reason += ` 提示: RSI 指标为 ${rsi.toFixed(1)} (超卖区)。`;
      if (recommendation === 'SELL') confidence -= 10;
    }

    return {
      symbol: stockInfo.code.toUpperCase(),
      name: stockInfo.name,
      currentPrice: Number(lastPrice.toFixed(2)),
      recommendation,
      confidence: Math.round(confidence),
      reason,
      history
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

  // Calculate initial average gain/loss
  for (let i = data.length - period; i < data.length; i++) {
    const change = data[i].close - data[i - 1].close;
    if (change > 0) gains += change;
    else losses -= change;
  }

  if (losses === 0) return 100;
  
  const rs = gains / losses;
  return 100 - (100 / (1 + rs));
}
