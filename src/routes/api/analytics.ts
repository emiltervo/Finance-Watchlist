import { json } from "@solidjs/router";
import type { APIEvent } from "@solidjs/start/server";
import { readFileSync } from "fs";
import { join } from "path";
import {
  calculateVolatility,
  calculateSharpeRatio,
  calculateBeta,
  calculateMaxDrawdown,
  calculateCorrelationMatrix
} from "~/utils/statistics";

const dataDir = join(process.cwd(), "data");

interface Watchlists {
  watchlists: Record<string, string[]>;
  current: string;
}

interface StockAnalytics {
  symbol: string;
  volatility30d: number;
  volatility90d: number;
  sharpeRatio: number;
  beta: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
}

interface AnalyticsResponse {
  stocks: StockAnalytics[];
  correlationMatrix?: {
    symbols: string[];
    matrix: number[][];
  };
}

/**
 * Fetch historical price data for a symbol
 */
async function fetchHistoricalPrices(symbol: string, days: number): Promise<number[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=${days}d`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
      }
    });

    if (!response.ok) {
      console.error(`Failed to fetch ${symbol}: ${response.status}`);
      return [];
    }

    const text = await response.text();
    if (!text || text.trim().length === 0) {
      console.error(`Empty response for ${symbol}`);
      return [];
    }

    const data = JSON.parse(text);
    const result = data?.chart?.result?.[0];

    if (!result?.indicators?.quote?.[0]?.close) {
      console.error(`No price data in response for ${symbol}`);
      return [];
    }

    const closes: number[] = result.indicators.quote[0].close;
    return closes.filter((price: number | null) => price !== null) as number[];
  } catch (error) {
    console.error(`Error fetching prices for ${symbol}:`, error);
    return [];
  }
}

/**
 * Fetch S&P 500 prices for beta calculation
 */
async function fetchMarketPrices(days: number): Promise<number[]> {
  return fetchHistoricalPrices("^GSPC", days);
}

/**
 * Calculate analytics for a single stock
 */
async function calculateStockAnalytics(
  symbol: string,
  marketPrices: number[]
): Promise<StockAnalytics | null> {
  const prices90d = await fetchHistoricalPrices(symbol, 90);

  if (prices90d.length < 30) {
    return null;
  }

  const prices30d = prices90d.slice(-30);

  // Calculate metrics
  const vol30d = calculateVolatility(prices30d);
  const vol90d = calculateVolatility(prices90d);
  const sharpe = calculateSharpeRatio(prices90d);
  const beta = calculateBeta(prices90d, marketPrices);
  const drawdown = calculateMaxDrawdown(prices90d);

  return {
    symbol,
    volatility30d: vol30d.annualized,
    volatility90d: vol90d.annualized,
    sharpeRatio: sharpe,
    beta,
    maxDrawdown: drawdown.maxDrawdown,
    maxDrawdownPercent: drawdown.maxDrawdownPercent
  };
}

export async function GET(event: APIEvent) {
  try {
    // Read watchlists
    const watchlistsPath = join(dataDir, "watchlists.json");
    const data = readFileSync(watchlistsPath, "utf-8");
    const { watchlists, current }: Watchlists = JSON.parse(data);

    const symbols = watchlists[current] || [];

    if (symbols.length === 0) {
      return json<AnalyticsResponse>({ stocks: [] });
    }

    // Fetch market data for beta calculations
    const marketPrices = await fetchMarketPrices(90);

    // Calculate analytics for each stock in parallel
    const analyticsPromises = symbols.map(symbol =>
      calculateStockAnalytics(symbol, marketPrices)
    );

    const analyticsResults = await Promise.all(analyticsPromises);
    const stocks = analyticsResults.filter((a): a is StockAnalytics => a !== null);

    // Calculate correlation matrix if we have multiple stocks
    let correlationMatrix = undefined;
    if (symbols.length > 1) {
      // Fetch 90-day prices for all stocks
      const pricesPromises = symbols.map(symbol => fetchHistoricalPrices(symbol, 90));
      const allPrices = await Promise.all(pricesPromises);

      // Build stock data map
      const stockData: Record<string, number[]> = {};
      symbols.forEach((symbol, i) => {
        if (allPrices[i].length >= 30) {
          stockData[symbol] = allPrices[i];
        }
      });

      if (Object.keys(stockData).length > 1) {
        correlationMatrix = calculateCorrelationMatrix(stockData);
      }
    }

    return json<AnalyticsResponse>({
      stocks,
      correlationMatrix
    });

  } catch (error) {
    console.error("Error calculating analytics:", error);
    return json<AnalyticsResponse>({ stocks: [] }, { status: 500 });
  }
}
