import { createSignal, onMount, createEffect, Show } from "solid-js";

interface ChartDataPoint { date: string; price: number }

interface PortfolioChartProps {
  days: number;
  onChangeDays: (days: number) => void;
  isDark: boolean;
  hideHeader?: boolean;
  watchlistName?: string; // Track watchlist changes to reload data
}

export default function PortfolioChart(props: PortfolioChartProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let chartInstance: any = null;
  const [dataPoints, setDataPoints] = createSignal<ChartDataPoint[]>([]);

  onMount(async () => {
    const { Chart, registerables } = await import("chart.js");
    Chart.register(...registerables);

    const ctx = canvasRef?.getContext("2d");
    if (!ctx) return;

    chartInstance = new Chart(ctx, {
      type: "line",
      data: { labels: [], datasets: [{ label: "Portfolio (index)", data: [], borderColor: props.isDark ? "#60a5fa" : "#3b82f6", backgroundColor: "transparent", tension: 0.2, pointRadius: 0 }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            ticks: { color: props.isDark ? "#9aa4b2" : "#666666", callback: (v: number) => (v as number).toFixed(0) },
            grid: { color: props.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }
          },
          x: { ticks: { color: props.isDark ? "#9aa4b2" : "#666666", maxRotation: 0, autoSkip: true, maxTicksLimit: 20 }, grid: { display: false } }
        }
      }
    });

    await load();
  });

  const load = async () => {
    if (!chartInstance) return;
    try {
      const resp = await fetch(`/api/chart/portfolio?days=${props.days}`);
      const arr: ChartDataPoint[] = await resp.json();
      setDataPoints(arr);
      if (arr.length === 0) return;
      chartInstance.data.labels = arr.map((d) => d.date);
      chartInstance.data.datasets[0].data = arr.map((d) => d.price);
      chartInstance.update('none'); // Use 'none' mode for smoother updates
    } catch (e) {
      console.error("Error loading portfolio chart:", e);
    }
  };

  createEffect(() => {
    // Track chartInstance, props.days, and props.watchlistName changes
    const days = props.days; // Access to track dependency
    const watchlist = props.watchlistName; // Access to track dependency
    if (chartInstance) {
      load();
    }
  });

  const options = [
    { d: 1, label: "1D" }, 
    { d: 7, label: "1W" }, 
    { d: 30, label: "1M" }, 
    { d: 90, label: "3M" }, 
    { d: 180, label: "6M" }, 
    { d: 365, label: "1Y" }, 
    { d: 1825, label: "5Y" }, 
    { d: -1, label: "All" }
  ];

  return (
    <div class="chart-container">
      <Show when={!props.hideHeader}>
        <div class="chart-header">
          <h2>Portfolio</h2>
          <select class="timeframe-select" value={props.days} onChange={(e) => props.onChangeDays(Number(e.currentTarget.value))}>
            {options.map((o) => (
              <option value={o.d}>{o.label}</option>
            ))}
          </select>
        </div>
      </Show>
      <div class="chart-wrapper">
        <canvas ref={canvasRef}></canvas>
      </div>
    </div>
  );
}
