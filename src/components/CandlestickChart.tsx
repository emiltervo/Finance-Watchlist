import { createSignal, createEffect, onMount, Show } from "solid-js";
import { calculateSMA, calculateEMA, calculateBollingerBands, calculateRSI, calculateMACD } from "~/utils/statistics";

interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface CandlestickChartProps {
  symbol: string | null;
  days: number;
  onChangeDays: (days: number) => void;
  isDark: boolean;
  hideHeader?: boolean;
}

type Indicator = "none" | "sma" | "ema" | "bollinger" | "rsi" | "macd";

export default function CandlestickChart(props: CandlestickChartProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let chartInstance: any = null;
  const [chartData, setChartData] = createSignal<OHLCV[]>([]);
  const [activeIndicator, setActiveIndicator] = createSignal<Indicator>("none");

  onMount(async () => {
    const { Chart, registerables } = await import("chart.js");
    Chart.register(...registerables);

    const ctx = canvasRef?.getContext("2d");
    if (!ctx) return;

    // Register custom candlestick chart type
    const candlestickPlugin = {
      id: 'candlestick',
      afterDatasetsDraw(chart: any) {
        const ctx = chart.ctx;
        const meta = chart.getDatasetMeta(0);
        const data = chartData();

        if (!data || data.length === 0) return;

        meta.data.forEach((bar: any, index: number) => {
          const candle = data[index];
          if (!candle) return;

          const x = bar.x;
          const barWidth = bar.width * 0.6;

          // Calculate Y positions
          const yHigh = chart.scales.y.getPixelForValue(candle.high);
          const yLow = chart.scales.y.getPixelForValue(candle.low);
          const yOpen = chart.scales.y.getPixelForValue(candle.open);
          const yClose = chart.scales.y.getPixelForValue(candle.close);

          const isGreen = candle.close >= candle.open;
          const color = isGreen
            ? (props.isDark ? "#22c55e" : "#16a34a")
            : (props.isDark ? "#ef4444" : "#dc2626");

          // Draw wick (high-low line)
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, yHigh);
          ctx.lineTo(x, yLow);
          ctx.stroke();

          // Draw body (open-close rectangle)
          ctx.fillStyle = color;
          const bodyTop = Math.min(yOpen, yClose);
          const bodyHeight = Math.abs(yClose - yOpen) || 1; // Minimum 1px for doji

          ctx.fillRect(x - barWidth / 2, bodyTop, barWidth, bodyHeight);
        });
      }
    };

    Chart.register(candlestickPlugin);

    chartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels: [],
        datasets: [
          {
            label: "Price",
            data: [],
            backgroundColor: "transparent",
            borderColor: "transparent",
            barPercentage: 0.95,
            categoryPercentage: 1.0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => {
                const index = context.dataIndex;
                const candle = chartData()[index];
                if (!candle) return "";
                return [
                  `Open: $${candle.open.toFixed(2)}`,
                  `High: $${candle.high.toFixed(2)}`,
                  `Low: $${candle.low.toFixed(2)}`,
                  `Close: $${candle.close.toFixed(2)}`,
                  `Volume: ${(candle.volume / 1000000).toFixed(2)}M`
                ];
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: false,
            ticks: {
              color: props.isDark ? "#9aa4b2" : "#666666",
              callback: (value) => "$" + (value as number).toFixed(2),
            },
            grid: {
              color: props.isDark
                ? "rgba(255,255,255,0.05)"
                : "rgba(0,0,0,0.05)",
            },
          },
          x: {
            ticks: {
              color: props.isDark ? "#9aa4b2" : "#666666",
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 20,
            },
            grid: { display: false },
          },
        },
      },
    });

    await loadChartData();
  });

  const loadChartData = async () => {
    if (!props.symbol || !chartInstance) return;

    try {
      const response = await fetch(`/api/chart/${props.symbol}?days=${props.days}&ohlcv=true`);
      const data: OHLCV[] = await response.json();
      setChartData(data);

      if (data.length === 0) return;

      // Set base data (using close prices for positioning)
      chartInstance.data.labels = data.map((d) => d.date);
      chartInstance.data.datasets[0].data = data.map((d) => d.close);

      // Add indicator overlays
      addIndicatorOverlay();

      chartInstance.update();
    } catch (error) {
      console.error("Error loading chart data:", error);
    }
  };

  const addIndicatorOverlay = () => {
    const data = chartData();
    if (data.length === 0 || !chartInstance) return;

    const closes = data.map(d => d.close);
    const indicator = activeIndicator();

    // Remove existing indicator datasets
    chartInstance.data.datasets = chartInstance.data.datasets.filter(
      (ds: any) => ds.label === "Price"
    );

    switch (indicator) {
      case "sma": {
        const sma20 = calculateSMA(closes, 20);
        const sma50 = calculateSMA(closes, 50);

        if (sma20.length > 0) {
          chartInstance.data.datasets.push({
            label: "SMA 20",
            data: [...Array(closes.length - sma20.length).fill(null), ...sma20],
            type: "line",
            borderColor: "#3b82f6",
            backgroundColor: "transparent",
            borderWidth: 2,
            pointRadius: 0,
          });
        }

        if (sma50.length > 0) {
          chartInstance.data.datasets.push({
            label: "SMA 50",
            data: [...Array(closes.length - sma50.length).fill(null), ...sma50],
            type: "line",
            borderColor: "#f59e0b",
            backgroundColor: "transparent",
            borderWidth: 2,
            pointRadius: 0,
          });
        }
        break;
      }

      case "ema": {
        const ema12 = calculateEMA(closes, 12);
        const ema26 = calculateEMA(closes, 26);

        chartInstance.data.datasets.push({
          label: "EMA 12",
          data: ema12,
          type: "line",
          borderColor: "#10b981",
          backgroundColor: "transparent",
          borderWidth: 2,
          pointRadius: 0,
        });

        chartInstance.data.datasets.push({
          label: "EMA 26",
          data: ema26,
          type: "line",
          borderColor: "#8b5cf6",
          backgroundColor: "transparent",
          borderWidth: 2,
          pointRadius: 0,
        });
        break;
      }

      case "bollinger": {
        const bands = calculateBollingerBands(closes, 20, 2);

        chartInstance.data.datasets.push({
          label: "BB Upper",
          data: [...Array(closes.length - bands.upper.length).fill(null), ...bands.upper],
          type: "line",
          borderColor: "#ef4444",
          backgroundColor: "transparent",
          borderWidth: 1,
          pointRadius: 0,
          borderDash: [5, 5],
        });

        chartInstance.data.datasets.push({
          label: "BB Middle",
          data: [...Array(closes.length - bands.middle.length).fill(null), ...bands.middle],
          type: "line",
          borderColor: "#3b82f6",
          backgroundColor: "transparent",
          borderWidth: 2,
          pointRadius: 0,
        });

        chartInstance.data.datasets.push({
          label: "BB Lower",
          data: [...Array(closes.length - bands.lower.length).fill(null), ...bands.lower],
          type: "line",
          borderColor: "#22c55e",
          backgroundColor: "transparent",
          borderWidth: 1,
          pointRadius: 0,
          borderDash: [5, 5],
        });
        break;
      }
    }
  };

  createEffect(() => {
    const symbol = props.symbol;
    const days = props.days;
    if (chartInstance && symbol) {
      loadChartData();
    }
  });

  createEffect(() => {
    // Redraw when indicator changes
    const _ = activeIndicator();
    if (chartInstance && chartData().length > 0) {
      addIndicatorOverlay();
      chartInstance.update();
    }
  });

  return (
    <div class="candlestick-container">
      <Show when={!props.hideHeader}>
        <div class="chart-header">
          <h2>
            <Show when={props.symbol} fallback="Select a stock to view chart">
              {props.symbol} - Candlestick Chart
            </Show>
          </h2>
        </div>
      </Show>

      <div class="indicator-controls">
        <label>Technical Indicators:</label>
        <select
          class="indicator-select"
          value={activeIndicator()}
          onChange={(e) => setActiveIndicator(e.currentTarget.value as Indicator)}
        >
          <option value="none">None</option>
          <option value="sma">SMA (20, 50)</option>
          <option value="ema">EMA (12, 26)</option>
          <option value="bollinger">Bollinger Bands</option>
        </select>
      </div>

      <div class="chart-wrapper">
        <canvas ref={canvasRef}></canvas>
      </div>
    </div>
  );
}
