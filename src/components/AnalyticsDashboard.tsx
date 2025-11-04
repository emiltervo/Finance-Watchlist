import { createSignal, createEffect, onMount, For, Show } from "solid-js";
import CorrelationHeatmap from "./CorrelationHeatmap";

interface StockAnalytics {
  symbol: string;
  volatility30d: number;
  volatility90d: number;
  sharpeRatio: number;
  beta: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
}

interface AnalyticsData {
  stocks: StockAnalytics[];
  correlationMatrix?: {
    symbols: string[];
    matrix: number[][];
  };
}

interface AnalyticsDashboardProps {
  isDark: boolean;
  watchlistName: string;
}

export default function AnalyticsDashboard(props: AnalyticsDashboardProps) {
  const [analytics, setAnalytics] = createSignal<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = createSignal<boolean>(true);
  const [activeTab, setActiveTab] = createSignal<"metrics" | "correlation">("metrics");

  const loadAnalytics = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/analytics");
      const data: AnalyticsData = await response.json();
      setAnalytics(data);
    } catch (error) {
      console.error("Error loading analytics:", error);
    } finally {
      setIsLoading(false);
    }
  };

  onMount(() => {
    loadAnalytics();
  });

  createEffect(() => {
    // Reload when watchlist changes
    const _ = props.watchlistName;
    loadAnalytics();
  });

  const formatPercent = (value: number): string => {
    return `${value >= 0 ? "+" : ""}${(value * 100).toFixed(2)}%`;
  };

  const formatNumber = (value: number, decimals: number = 2): string => {
    return value.toFixed(decimals);
  };

  const getBetaColor = (beta: number): string => {
    if (beta > 1.2) return props.isDark ? "#ef4444" : "#dc2626"; // High risk
    if (beta < 0.8) return props.isDark ? "#22c55e" : "#16a34a"; // Low risk
    return props.isDark ? "#f59e0b" : "#d97706"; // Moderate risk
  };

  const getSharpeColor = (sharpe: number): string => {
    if (sharpe > 1.5) return props.isDark ? "#22c55e" : "#16a34a"; // Excellent
    if (sharpe > 1.0) return props.isDark ? "#3b82f6" : "#2563eb"; // Good
    if (sharpe > 0.5) return props.isDark ? "#f59e0b" : "#d97706"; // Fair
    return props.isDark ? "#ef4444" : "#dc2626"; // Poor
  };

  return (
    <div class="analytics-dashboard">
      <div class="analytics-header">
        <h2>Quantitative Analytics</h2>
        <div class="analytics-tabs">
          <button
            class={`analytics-tab ${activeTab() === "metrics" ? "active" : ""}`}
            onClick={() => setActiveTab("metrics")}
          >
            Risk Metrics
          </button>
          <button
            class={`analytics-tab ${activeTab() === "correlation" ? "active" : ""}`}
            onClick={() => setActiveTab("correlation")}
          >
            Correlation Matrix
          </button>
        </div>
      </div>

      <Show when={isLoading()}>
        <div class="analytics-loading">
          <div class="spinner-small"></div>
          <span>Calculating analytics...</span>
        </div>
      </Show>

      <Show when={!isLoading() && analytics()}>
        <Show when={activeTab() === "metrics"}>
          <div class="analytics-metrics">
            <Show when={analytics()!.stocks.length === 0}>
              <div class="analytics-empty">
                No analytics data available. Add stocks to your watchlist.
              </div>
            </Show>

            <Show when={analytics()!.stocks.length > 0}>
              <div class="metrics-grid">
                <For each={analytics()!.stocks}>
                  {(stock) => (
                    <div class="metric-card">
                      <div class="metric-card-header">
                        <h3>{stock.symbol}</h3>
                      </div>
                      <div class="metric-card-body">
                        <div class="metric-row">
                          <span class="metric-label">Volatility (30D):</span>
                          <span class="metric-value">{formatPercent(stock.volatility30d)}</span>
                        </div>
                        <div class="metric-row">
                          <span class="metric-label">Volatility (90D):</span>
                          <span class="metric-value">{formatPercent(stock.volatility90d)}</span>
                        </div>
                        <div class="metric-row">
                          <span class="metric-label">Sharpe Ratio:</span>
                          <span
                            class="metric-value"
                            style={{ color: getSharpeColor(stock.sharpeRatio) }}
                          >
                            {formatNumber(stock.sharpeRatio)}
                          </span>
                        </div>
                        <div class="metric-row">
                          <span class="metric-label">Beta:</span>
                          <span
                            class="metric-value"
                            style={{ color: getBetaColor(stock.beta) }}
                          >
                            {formatNumber(stock.beta)}
                          </span>
                        </div>
                        <div class="metric-row">
                          <span class="metric-label">Max Drawdown:</span>
                          <span class="metric-value negative">
                            -{formatPercent(stock.maxDrawdownPercent / 100)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </For>
              </div>

              <div class="metrics-legend">
                <h4>Metric Explanations:</h4>
                <ul>
                  <li><strong>Volatility:</strong> Annualized standard deviation of returns (EWMA with λ=0.94)</li>
                  <li><strong>Sharpe Ratio:</strong> Risk-adjusted return ({">"}1.5 = excellent, {">"}1.0 = good, {">"}0.5 = fair)</li>
                  <li><strong>Beta:</strong> Systematic risk vs S&P 500 ({">"}1.2 = high risk, {"<"}0.8 = low risk)</li>
                  <li><strong>Max Drawdown:</strong> Largest peak-to-trough decline in 90-day period</li>
                </ul>
              </div>
            </Show>
          </div>
        </Show>

        <Show when={activeTab() === "correlation"}>
          <div class="analytics-correlation">
            <Show when={!analytics()!.correlationMatrix}>
              <div class="analytics-empty">
                Add at least 2 stocks to view correlation matrix.
              </div>
            </Show>

            <Show when={analytics()!.correlationMatrix}>
              <div class="correlation-container">
                <p class="correlation-description">
                  Pearson correlation coefficients between stock returns.
                  Green = positive correlation, Red = negative correlation.
                </p>
                <CorrelationHeatmap
                  symbols={analytics()!.correlationMatrix!.symbols}
                  matrix={analytics()!.correlationMatrix!.matrix}
                  isDark={props.isDark}
                />
                <div class="correlation-legend">
                  <div class="correlation-scale">
                    <span>-1.0</span>
                    <span>Perfect negative correlation</span>
                  </div>
                  <div class="correlation-scale">
                    <span>0.0</span>
                    <span>No correlation</span>
                  </div>
                  <div class="correlation-scale">
                    <span>+1.0</span>
                    <span>Perfect positive correlation</span>
                  </div>
                </div>
              </div>
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  );
}
