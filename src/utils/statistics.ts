/**
 * Statistical utility functions for quantitative analysis
 * Pure functions following functional programming principles
 */

export interface PriceData {
  date: string;
  price: number;
}

export interface VolatilityResult {
  value: number;
  annualized: number;
}

export interface CorrelationMatrix {
  symbols: string[];
  matrix: number[][];
}

/**
 * Calculate returns from price series
 * Returns: (P_t - P_{t-1}) / P_{t-1}
 */
export function calculateReturns(prices: number[]): number[] {
  if (prices.length < 2) return [];

  const returns: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const ret = (prices[i] - prices[i - 1]) / prices[i - 1];
    returns.push(ret);
  }
  return returns;
}

/**
 * Calculate standard deviation
 */
export function standardDeviation(values: number[]): number {
  if (values.length === 0) return 0;

  const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
  const squaredDiffs = values.map(val => Math.pow(val - mean, 2));
  const variance = squaredDiffs.reduce((sum, val) => sum + val, 0) / values.length;

  return Math.sqrt(variance);
}

/**
 * Calculate rolling volatility with exponentially weighted moving average
 * lambda = 0.94 is industry standard (RiskMetrics)
 */
export function calculateVolatility(
  prices: number[],
  lambda: number = 0.94
): VolatilityResult {
  const returns = calculateReturns(prices);
  if (returns.length === 0) return { value: 0, annualized: 0 };

  // EWMA volatility
  let variance = 0;
  for (let i = 0; i < returns.length; i++) {
    const weight = Math.pow(lambda, returns.length - 1 - i) * (1 - lambda);
    variance += weight * Math.pow(returns[i], 2);
  }

  const dailyVol = Math.sqrt(variance);
  const annualizedVol = dailyVol * Math.sqrt(252); // 252 trading days

  return {
    value: dailyVol,
    annualized: annualizedVol
  };
}

/**
 * Calculate Pearson correlation coefficient between two return series
 */
export function correlation(returns1: number[], returns2: number[]): number {
  const n = Math.min(returns1.length, returns2.length);
  if (n === 0) return 0;

  // Calculate means
  const mean1 = returns1.slice(0, n).reduce((sum, val) => sum + val, 0) / n;
  const mean2 = returns2.slice(0, n).reduce((sum, val) => sum + val, 0) / n;

  // Calculate covariance and standard deviations
  let covariance = 0;
  let variance1 = 0;
  let variance2 = 0;

  for (let i = 0; i < n; i++) {
    const diff1 = returns1[i] - mean1;
    const diff2 = returns2[i] - mean2;

    covariance += diff1 * diff2;
    variance1 += diff1 * diff1;
    variance2 += diff2 * diff2;
  }

  const stdDev1 = Math.sqrt(variance1);
  const stdDev2 = Math.sqrt(variance2);

  if (stdDev1 === 0 || stdDev2 === 0) return 0;

  return covariance / (stdDev1 * stdDev2);
}

/**
 * Calculate correlation matrix for multiple stocks
 */
export function calculateCorrelationMatrix(
  stockData: Record<string, number[]>
): CorrelationMatrix {
  const symbols = Object.keys(stockData);
  const n = symbols.length;
  const matrix: number[][] = Array(n).fill(0).map(() => Array(n).fill(0));

  // Calculate returns for each stock
  const returnsMap: Record<string, number[]> = {};
  for (const symbol of symbols) {
    returnsMap[symbol] = calculateReturns(stockData[symbol]);
  }

  // Calculate correlation for each pair
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1.0; // Self-correlation is always 1
      } else {
        matrix[i][j] = correlation(returnsMap[symbols[i]], returnsMap[symbols[j]]);
      }
    }
  }

  return { symbols, matrix };
}

/**
 * Calculate Sharpe ratio (risk-adjusted return)
 * Assumes risk-free rate of 0 for simplicity
 */
export function calculateSharpeRatio(
  prices: number[],
  riskFreeRate: number = 0
): number {
  const returns = calculateReturns(prices);
  if (returns.length === 0) return 0;

  const meanReturn = returns.reduce((sum, val) => sum + val, 0) / returns.length;
  const stdDev = standardDeviation(returns);

  if (stdDev === 0) return 0;

  // Annualize: mean * 252 trading days, stdDev * sqrt(252)
  const annualizedReturn = meanReturn * 252;
  const annualizedStdDev = stdDev * Math.sqrt(252);

  return (annualizedReturn - riskFreeRate) / annualizedStdDev;
}

/**
 * Calculate Beta (systematic risk relative to market)
 * Beta = Cov(stock, market) / Var(market)
 */
export function calculateBeta(
  stockPrices: number[],
  marketPrices: number[]
): number {
  const stockReturns = calculateReturns(stockPrices);
  const marketReturns = calculateReturns(marketPrices);

  const n = Math.min(stockReturns.length, marketReturns.length);
  if (n === 0) return 1.0; // Default beta

  const meanStock = stockReturns.slice(0, n).reduce((sum, val) => sum + val, 0) / n;
  const meanMarket = marketReturns.slice(0, n).reduce((sum, val) => sum + val, 0) / n;

  let covariance = 0;
  let marketVariance = 0;

  for (let i = 0; i < n; i++) {
    const stockDiff = stockReturns[i] - meanStock;
    const marketDiff = marketReturns[i] - meanMarket;

    covariance += stockDiff * marketDiff;
    marketVariance += marketDiff * marketDiff;
  }

  if (marketVariance === 0) return 1.0;

  return covariance / marketVariance;
}

/**
 * Calculate maximum drawdown (largest peak-to-trough decline)
 */
export function calculateMaxDrawdown(prices: number[]): {
  maxDrawdown: number;
  maxDrawdownPercent: number;
  peakIndex: number;
  troughIndex: number;
} {
  if (prices.length === 0) {
    return { maxDrawdown: 0, maxDrawdownPercent: 0, peakIndex: 0, troughIndex: 0 };
  }

  let maxDrawdown = 0;
  let maxDrawdownPercent = 0;
  let peak = prices[0];
  let peakIndex = 0;
  let troughIndex = 0;
  let currentPeakIndex = 0;

  for (let i = 1; i < prices.length; i++) {
    if (prices[i] > peak) {
      peak = prices[i];
      currentPeakIndex = i;
    }

    const drawdown = peak - prices[i];
    const drawdownPercent = (drawdown / peak) * 100;

    if (drawdownPercent > maxDrawdownPercent) {
      maxDrawdown = drawdown;
      maxDrawdownPercent = drawdownPercent;
      peakIndex = currentPeakIndex;
      troughIndex = i;
    }
  }

  return { maxDrawdown, maxDrawdownPercent, peakIndex, troughIndex };
}

/**
 * Calculate Simple Moving Average
 */
export function calculateSMA(prices: number[], period: number): number[] {
  if (prices.length < period) return [];

  const sma: number[] = [];
  for (let i = period - 1; i < prices.length; i++) {
    const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    sma.push(sum / period);
  }

  return sma;
}

/**
 * Calculate Exponential Moving Average
 */
export function calculateEMA(prices: number[], period: number): number[] {
  if (prices.length === 0) return [];

  const multiplier = 2 / (period + 1);
  const ema: number[] = [prices[0]];

  for (let i = 1; i < prices.length; i++) {
    const value = (prices[i] - ema[i - 1]) * multiplier + ema[i - 1];
    ema.push(value);
  }

  return ema;
}

/**
 * Calculate Bollinger Bands (SMA ± 2σ)
 */
export function calculateBollingerBands(
  prices: number[],
  period: number = 20,
  stdDevMultiplier: number = 2
): { upper: number[]; middle: number[]; lower: number[] } {
  const sma = calculateSMA(prices, period);
  const upper: number[] = [];
  const lower: number[] = [];

  for (let i = period - 1; i < prices.length; i++) {
    const slice = prices.slice(i - period + 1, i + 1);
    const stdDev = standardDeviation(slice);
    const middle = sma[i - period + 1];

    upper.push(middle + stdDevMultiplier * stdDev);
    lower.push(middle - stdDevMultiplier * stdDev);
  }

  return { upper, middle: sma, lower };
}

/**
 * Calculate RSI (Relative Strength Index)
 */
export function calculateRSI(prices: number[], period: number = 14): number[] {
  if (prices.length < period + 1) return [];

  const changes: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    changes.push(prices[i] - prices[i - 1]);
  }

  const rsi: number[] = [];
  let avgGain = 0;
  let avgLoss = 0;

  // Initial average
  for (let i = 0; i < period; i++) {
    if (changes[i] >= 0) {
      avgGain += changes[i];
    } else {
      avgLoss += Math.abs(changes[i]);
    }
  }
  avgGain /= period;
  avgLoss /= period;

  if (avgLoss === 0) {
    rsi.push(100);
  } else {
    const rs = avgGain / avgLoss;
    rsi.push(100 - (100 / (1 + rs)));
  }

  // Subsequent values using smoothed averages
  for (let i = period; i < changes.length; i++) {
    const change = changes[i];
    const gain = change >= 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      rsi.push(100);
    } else {
      const rs = avgGain / avgLoss;
      rsi.push(100 - (100 / (1 + rs)));
    }
  }

  return rsi;
}

/**
 * Calculate MACD (Moving Average Convergence Divergence)
 */
export function calculateMACD(
  prices: number[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9
): { macd: number[]; signal: number[]; histogram: number[] } {
  const fastEMA = calculateEMA(prices, fastPeriod);
  const slowEMA = calculateEMA(prices, slowPeriod);

  // MACD line = fast EMA - slow EMA
  const macd: number[] = [];
  const startIndex = slowPeriod - 1;

  for (let i = startIndex; i < prices.length; i++) {
    macd.push(fastEMA[i] - slowEMA[i]);
  }

  // Signal line = EMA of MACD
  const signal = calculateEMA(macd, signalPeriod);

  // Histogram = MACD - Signal
  const histogram: number[] = [];
  const signalStartIndex = signalPeriod - 1;

  for (let i = signalStartIndex; i < macd.length; i++) {
    histogram.push(macd[i] - signal[i - signalStartIndex]);
  }

  return { macd, signal, histogram };
}
