// Server-side stock data fetching utilities
import { readFile, writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { getCookie } from 'vinxi/server';

const WATCHLISTS_FILE = join(process.cwd(), 'data', 'watchlists.json');

export interface StockInfo {
  symbol: string;
  price: number;
  change: number;
  change_percent: number;
  error?: string;
}

export interface ChartDataPoint {
  date: string;
  price: number;
}

export interface OHLCVDataPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface WatchlistsData {
  watchlists: Record<string, string[]>;
  current: string;
}

const defaultWatchlists = (): WatchlistsData => ({
  watchlists: { "My Watchlist": ["AAPL", "GOOGL", "MSFT"] },
  current: "My Watchlist"
});

async function ensureDataDir() {
  const dataDir = join(process.cwd(), 'data');
  if (!existsSync(dataDir)) {
    await mkdir(dataDir, { recursive: true });
  }
}

export async function loadWatchlists(): Promise<WatchlistsData> {
  try {
    await ensureDataDir();
    if (!existsSync(WATCHLISTS_FILE)) {
      const defaults = defaultWatchlists();
      await saveWatchlists(defaults);
      return defaults;
    }
    const data = await readFile(WATCHLISTS_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return {
      watchlists: parsed.watchlists || {},
      current: parsed.current || Object.keys(parsed.watchlists || {})[0] || "My Watchlist"
    };
  } catch (error) {
    console.error('Error loading watchlists:', error);
    return defaultWatchlists();
  }
}

export async function saveWatchlists(data: WatchlistsData): Promise<void> {
  try {
    await ensureDataDir();
    await writeFile(WATCHLISTS_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error saving watchlists:', error);
  }
}

export async function getStockInfo(symbol: string, timeframe: string = '1d'): Promise<StockInfo> {
  try {
    // Use Yahoo Finance API
    const periodMap: Record<string, string> = {
      '1d': '5d',
      '1w': '1mo',
      '1m': '3mo',
      '3m': '6mo',
      '6m': '1y',
      '1y': '2y',
      'all': 'max'
    };
    
    const period = periodMap[timeframe] || '5d';
    const interval = timeframe === '1d' ? '1d' : '1d';
    
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=0&period2=9999999999&interval=${interval}&range=${period}`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch stock data');
    }
    
    const data = await response.json();
    const result = data.chart?.result?.[0];
    
    if (!result || !result.timestamp || result.timestamp.length < 2) {
      return {
        symbol,
        price: 0,
        change: 0,
        change_percent: 0,
        error: 'No data available'
      };
    }
    
    const closes = result.indicators.quote[0].close.filter((c: number | null) => c !== null);
    
    if (closes.length < 2) {
      return {
        symbol,
        price: 0,
        change: 0,
        change_percent: 0,
        error: 'Insufficient data'
      };
    }
    
    const currentPrice = closes[closes.length - 1];
    
    // Calculate comparison price based on timeframe
    let comparePrice: number;
    if (timeframe === '1d' && closes.length >= 2) {
      comparePrice = closes[closes.length - 2];
    } else if (timeframe === '1w' && closes.length >= 7) {
      comparePrice = closes[closes.length - 7];
    } else if (timeframe === '1m' && closes.length >= 30) {
      comparePrice = closes[closes.length - 30];
    } else if (timeframe === '3m' && closes.length >= 90) {
      comparePrice = closes[closes.length - 90];
    } else if (timeframe === '6m' && closes.length >= 180) {
      comparePrice = closes[closes.length - 180];
    } else if (timeframe === '1y' && closes.length >= 252) {
      comparePrice = closes[closes.length - 252];
    } else {
      comparePrice = closes[0];
    }
    
    const change = currentPrice - comparePrice;
    const changePct = (change / comparePrice) * 100;
    
    return {
      symbol,
      price: Math.round(currentPrice * 100) / 100,
      change: Math.round(change * 100) / 100,
      change_percent: Math.round(changePct * 100) / 100
    };
  } catch (error) {
    console.error(`Error fetching stock ${symbol}:`, error);
    return {
      symbol,
      price: 0,
      change: 0,
      change_percent: 0,
      error: String(error)
    };
  }
}

function getTodayNewYorkOpenEpochSeconds(now: Date = new Date()): number {
  // Compute today's 9:30 AM in America/New_York as a UTC epoch seconds
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const parts = formatter.formatToParts(now);
  const year = Number(parts.find(p => p.type === 'year')?.value);
  const month = Number(parts.find(p => p.type === 'month')?.value);
  const day = Number(parts.find(p => p.type === 'day')?.value);
  // Build a string in New York time and parse as Date using that timezone via toLocaleString
  const nyDateStr = `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}T09:30:00`;
  // Convert this NY time to UTC by asking for its timestamp via Date with timeZone option
  const nyFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  // Break apart and construct a UTC Date.
  const partsOpen = nyFormatter.formatToParts(new Date(nyDateStr));
  const Y = Number(partsOpen.find(p => p.type === 'year')?.value);
  const M = Number(partsOpen.find(p => p.type === 'month')?.value);
  const D = Number(partsOpen.find(p => p.type === 'day')?.value);
  const h = Number(partsOpen.find(p => p.type === 'hour')?.value);
  const m = Number(partsOpen.find(p => p.type === 'minute')?.value);
  const s = Number(partsOpen.find(p => p.type === 'second')?.value);
  // Create a Date as if the parts are in local, then adjust using timezone offset between NY and UTC at that instant
  const nyLocal = new Date(Date.UTC(Y, M - 1, D, h, m, s));
  return Math.floor(nyLocal.getTime() / 1000);
}

export async function getChartData(symbol: string, days?: number): Promise<ChartDataPoint[]>;
export async function getChartData(symbol: string, days: number, ohlcv: true): Promise<OHLCVDataPoint[]>;
export async function getChartData(symbol: string, days: number = 30, ohlcv: boolean = false): Promise<ChartDataPoint[] | OHLCVDataPoint[]> {
  try {
    // Special intraday handling for 1 day: start at market open and grow as day progresses
    if (days === 1) {
      // Rolling last 24 hours in 1-minute granularity to support pre/post and 24/7 assets
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=1d&interval=1m`;
      const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!response.ok) throw new Error('Failed to fetch intraday chart data');
      const data = await response.json();
      const result = data.chart?.result?.[0];
      if (!result || !result.timestamp) return [];

      const timestamps: number[] = result.timestamp;
      const closes: (number | null)[] = result.indicators?.quote?.[0]?.close || [];

      const nowSec = Math.floor(Date.now() / 1000);
      const startWindow = nowSec - 24 * 60 * 60; // last 24h

      const timeLabel = new Intl.DateTimeFormat('en-US', {
        hour: '2-digit', minute: '2-digit', hour12: false
      });

      const chartData: ChartDataPoint[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        const close = closes[i];
        if (close === null) continue;
        if (ts < startWindow) continue;
        chartData.push({ date: timeLabel.format(new Date(ts * 1000)), price: Math.round(close * 100) / 100 });
      }

      // Fallback: if nothing in last 24h (rare), include all returned points
      if (chartData.length === 0) {
        for (let i = 0; i < timestamps.length; i++) {
          const close = closes[i];
          if (close === null) continue;
          chartData.push({ date: timeLabel.format(new Date(timestamps[i] * 1000)), price: Math.round(close * 100) / 100 });
        }
      }

      return chartData;
    }

    // Default historical candles by requested horizon
    let period: string;
    if (days <= 7) period = '7d';
    else if (days <= 30) period = '1mo';
    else if (days <= 90) period = '3mo';
    else if (days <= 180) period = '6mo';
    else if (days <= 365) period = '1y';
    else if (days <= 1825) period = '5y';
    else if (days < 0) period = 'max';
    else period = 'max';
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${period}&interval=1d`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch chart data');
    }
    
    const data = await response.json();
    const result = data.chart?.result?.[0];
    
    if (!result || !result.timestamp) {
      return [];
    }
    
    const timestamps = result.timestamp;
    const quote = result.indicators.quote[0];
    const closes = quote.close;

    if (ohlcv) {
      // Return OHLCV data
      const opens = quote.open || [];
      const highs = quote.high || [];
      const lows = quote.low || [];
      const volumes = quote.volume || [];

      const ohlcvData: OHLCVDataPoint[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        if (closes[i] !== null && opens[i] !== null && highs[i] !== null && lows[i] !== null) {
          const date = new Date(timestamps[i] * 1000);
          ohlcvData.push({
            date: date.toISOString().split('T')[0],
            open: Math.round(opens[i] * 100) / 100,
            high: Math.round(highs[i] * 100) / 100,
            low: Math.round(lows[i] * 100) / 100,
            close: Math.round(closes[i] * 100) / 100,
            volume: volumes[i] || 0
          });
        }
      }
      return ohlcvData;
    } else {
      // Return simple price data
      const chartData: ChartDataPoint[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        if (closes[i] !== null) {
          const date = new Date(timestamps[i] * 1000);
          chartData.push({
            date: date.toISOString().split('T')[0],
            price: Math.round(closes[i] * 100) / 100
          });
        }
      }
      return chartData;
    }
  } catch (error) {
    console.error(`Error fetching chart data for ${symbol}:`, error);
    return [];
  }
}

// Fetch time-series for portfolio aggregation by timeframe string
export async function getTimeSeriesForTimeframe(symbol: string, timeframe: string): Promise<{ t: number; price: number }[]> {
  const tf = timeframe.toLowerCase();
  // Map to Yahoo range/interval
  const map: Record<string, { range: string; interval: string }> = {
    '1d': { range: '1d', interval: '1m' },
    '1w': { range: '7d', interval: '1d' },
    '1m': { range: '1mo', interval: '1d' },
    '3m': { range: '3mo', interval: '1d' },
    '6m': { range: '6mo', interval: '1d' },
    '1y': { range: '1y', interval: '1d' },
    '5y': { range: '5y', interval: '1wk' },
    'all': { range: 'max', interval: '1mo' },
  };
  const conf = map[tf] || map['1m'];
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${conf.range}&interval=${conf.interval}`;
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) return [];
  const data = await response.json();
  const result = data.chart?.result?.[0];
  if (!result || !result.timestamp) return [];
  const timestamps: number[] = result.timestamp;
  const closes: (number | null)[] = result.indicators?.quote?.[0]?.close || [];
  const series: { t: number; price: number }[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const c = closes[i];
    if (c === null) continue;
    series.push({ t: timestamps[i], price: Math.round(c * 100) / 100 });
  }
  // For 1d, limit to last 24h to keep consistent
  if (tf === '1d') {
    const start = Math.floor(Date.now() / 1000) - 24 * 60 * 60;
    return series.filter(p => p.t >= start);
  }
  return series;
}

export async function validateSymbol(symbol: string): Promise<boolean> {
  const info = await getStockInfo(symbol, '1d');
  return !info.error && info.price > 0;
}
export async function getCurrentWatchlistSymbols(): Promise<string[]> {
  // Read from persisted server-side storage to avoid relying on client APIs
  const { watchlists, current } = await loadWatchlists();
  return watchlists[current] || [];
}