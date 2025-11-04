import { createSignal, createEffect, onMount, Show } from "solid-js";

interface ChartDataPoint {
  date: string;
  price: number;
}

interface StockChartProps {
  symbol: string | null;
  days: number;
  onChangeDays: (days: number) => void;
  isDark: boolean;
  hideHeader?: boolean;
}

export default function StockChart(props: StockChartProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let chartInstance: any = null;
  const [chartData, setChartData] = createSignal<ChartDataPoint[]>([]);
  let intradayIntervalId: number | undefined;

  onMount(async () => {
    const { Chart, registerables } = await import("chart.js");
    Chart.register(...registerables);

    const ctx = canvasRef?.getContext("2d");
    if (!ctx) return;

    chartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels: [],
        datasets: [
          {
            label: "Price",
            data: [],
            backgroundColor: [],
            borderColor: [],
            borderWidth: 0,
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
              label: (context) => "$" + context.parsed.y.toFixed(2),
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
      const response = await fetch(`/api/chart/${props.symbol}?days=${props.days}`);
      const data: ChartDataPoint[] = await response.json();
      setChartData(data);
  
      if (data.length === 0) return;
  
      const prices = data.map((d) => d.price);
  
      // Determine color for each bar based on previous value
      const baseColors = prices.map((price, i) => {
        if (i === 0) return props.isDark ? "rgba(34, 197, 94, 0.8)" : "rgba(34, 197, 94, 0.7)";
        const prev = prices[i - 1];
        if (price >= prev) {
          return props.isDark ? "rgba(34, 197, 94, 0.8)" : "rgba(34, 197, 94, 0.7)";
        } else {
          return props.isDark ? "rgba(239, 68, 68, 0.8)" : "rgba(239, 68, 68, 0.7)";
        }
      });
  
      chartInstance.data.labels = data.map((d) => d.date);
      chartInstance.data.datasets[0].data = prices;
      chartInstance.data.datasets[0].backgroundColor = [...baseColors];
      chartInstance.data.datasets[0].borderColor = [...baseColors];
      chartInstance.update();
  
      // 🔥 Flash animation for latest bar
      const lastIndex = prices.length - 1;
      const isUp = prices[lastIndex] >= prices[lastIndex - 1];
      const flashColor = isUp
        ? props.isDark ? "rgba(34, 197, 94, 1)" : "rgba(34, 197, 94, 1)"
        : props.isDark ? "rgba(239, 68, 68, 1)" : "rgba(239, 68, 68, 1)";
  
      chartInstance.data.datasets[0].backgroundColor[lastIndex] = flashColor;
      chartInstance.data.datasets[0].borderColor[lastIndex] = flashColor;
      chartInstance.update();
  
      // Smooth fade back after 500 ms
      setTimeout(() => {
        chartInstance.data.datasets[0].backgroundColor[lastIndex] = baseColors[lastIndex];
        chartInstance.data.datasets[0].borderColor[lastIndex] = baseColors[lastIndex];
        chartInstance.update();
      }, 500);
  
    } catch (error) {
      console.error("Error loading chart data:", error);
    }
  };
  
  // Auto-refresh intraday chart every minute while 1D is active
  createEffect(() => {
    // Clear any existing interval
    if (intradayIntervalId) {
      clearInterval(intradayIntervalId);
      intradayIntervalId = undefined;
    }
    if (props.days === 1 && props.symbol) {
      intradayIntervalId = window.setInterval(() => {
        loadChartData();
      }, 60000);
    }
  });

  onMount(() => {
    // Ensure interval is cleared on unmount
    return () => {
      if (intradayIntervalId) clearInterval(intradayIntervalId);
    };
  });


  createEffect(() => {
    // Track symbol and days changes - SolidJS will track both props automatically
    const symbol = props.symbol; // Access to track dependency
    const days = props.days; // Access to track dependency
    if (chartInstance && symbol) {
      loadChartData();
    }
  });

  const changeDays = (days: number, event: MouseEvent) => {
    props.onChangeDays(days);
    const buttons = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll(".time-btn");
    buttons?.forEach((btn) => btn.classList.remove("active"));
    (event.currentTarget as HTMLElement).classList.add("active");
  };

  return (
    <div class="chart-container">
      <Show when={!props.hideHeader}>
        <div class="chart-header">
          <h2>
            <Show when={props.symbol} fallback="Select a stock to view chart">
              {props.symbol} - {props.days} days
            </Show>
          </h2>
          <div class="time-buttons">
            {[1, 7, 30, 90, 180].map((d) => (
              <button
                class={`time-btn ${props.days === d ? "active" : ""}`}
                onClick={(e) => changeDays(d, e)}
              >
                {d === 1 ? "1D" : d === 7 ? "1W" : d === 30 ? "1M" : d === 90 ? "3M" : "6M"}
              </button>
            ))}
          </div>
        </div>
      </Show>
      <div class="chart-wrapper">
        <canvas ref={canvasRef}></canvas>
      </div>
    </div>
  );
}
