import { createSignal, createEffect, onMount, onCleanup, For, Show } from "solid-js";
import StockChart from "~/components/StockChart";
import PortfolioChart from "~/components/PortfolioChart";
import Spinner from "~/components/Spinner";
import AnalyticsDashboard from "~/components/AnalyticsDashboard";
import KeyboardShortcuts from "~/components/KeyboardShortcuts";

interface StockInfo {
  symbol: string;
  price: number;
  change: number;
  change_percent: number;
  error?: string;
}

export default function Home() {
  const [watchlists, setWatchlists] = createSignal<Record<string, string[]>>({});
  const [currentWatchlistName, setCurrentWatchlistName] = createSignal<string>("My Watchlist");
  const [stocks, setStocks] = createSignal<StockInfo[]>([]);
  const [currentSymbol, setCurrentSymbol] = createSignal<string | null>(null);
  const [currentTimeframe, setCurrentTimeframe] = createSignal<string>("1d");
  const [currentDays, setCurrentDays] = createSignal<number>(1);
  const [symbolInput, setSymbolInput] = createSignal<string>("");
  const [message, setMessage] = createSignal<{ text: string; type: "success" | "error" } | null>(null);
  const [isDark, setIsDark] = createSignal<boolean>(false);
  const [isLoading, setIsLoading] = createSignal<boolean>(false);
  const [refreshInterval, setRefreshInterval] = createSignal<number>(5000);
  const [isRefreshing, setIsRefreshing] = createSignal<boolean>(false);
  const [lastPrices, setLastPrices] = createSignal<Record<string, number>>({});
  const [showSpinner, setShowSpinner] = createSignal<boolean>(false);
  const [priceDirections, setPriceDirections] = createSignal<Record<string, boolean>>({});
  const [isModalOpen, setIsModalOpen] = createSignal<boolean>(false);
  const [modalTimeframe, setModalTimeframe] = createSignal<string>("1d");
  const [portfolioDays, setPortfolioDays] = createSignal<number>(30);
  const [chartSelection, setChartSelection] = createSignal<string>("portfolio");
  const [avgChangePercent, setAvgChangePercent] = createSignal<number>(0);
  const [lastAvgChangePercent, setLastAvgChangePercent] = createSignal<number | undefined>(undefined);
  const [avgChangeDirection, setAvgChangeDirection] = createSignal<boolean | undefined>(undefined);
  const [showShortcuts, setShowShortcuts] = createSignal<boolean>(false);
  const [selectedStockIndex, setSelectedStockIndex] = createSignal<number>(-1);

  let intervalId: number | undefined;

  // Load watchlists on mount
  onMount(async () => {
    // Load theme
    const savedTheme = localStorage.getItem("theme");
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = savedTheme || (prefersDark ? "dark" : "light");
    setIsDark(theme === "dark");
    if (theme === "dark") {
      document.body.classList.add("dark");
    }

    await loadWatchlists();
    await loadWatchlistData();
    startAutoRefresh();

    // Add keyboard shortcuts listener
    const handleKeyboard = (e: KeyboardEvent) => {
      // Ignore if typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case "?":
          e.preventDefault();
          setShowShortcuts(!showShortcuts());
          break;
        case "t":
          e.preventDefault();
          toggleTheme();
          break;
        case "p":
          e.preventDefault();
          setChartSelection("portfolio");
          break;
        case "n":
          e.preventDefault();
          createWatchlist();
          break;
        case "d":
          e.preventDefault();
          deleteWatchlist();
          break;
        case "r":
          e.preventDefault();
          loadWatchlistData();
          break;
        case "1":
          e.preventDefault();
          setCurrentTimeframe("1d");
          changeTimeframe();
          break;
        case "2":
          e.preventDefault();
          setCurrentTimeframe("1w");
          changeTimeframe();
          break;
        case "3":
          e.preventDefault();
          setCurrentTimeframe("1m");
          changeTimeframe();
          break;
        case "4":
          e.preventDefault();
          setCurrentTimeframe("3m");
          changeTimeframe();
          break;
        case "5":
          e.preventDefault();
          setCurrentTimeframe("6m");
          changeTimeframe();
          break;
        case "6":
          e.preventDefault();
          setCurrentTimeframe("1y");
          changeTimeframe();
          break;
        case "Escape":
          e.preventDefault();
          if (showShortcuts()) {
            setShowShortcuts(false);
          } else if (isModalOpen()) {
            setIsModalOpen(false);
          }
          break;
        case "ArrowUp":
          e.preventDefault();
          if (stocks().length > 0) {
            const newIndex = Math.max(0, selectedStockIndex() - 1);
            setSelectedStockIndex(newIndex);
          }
          break;
        case "ArrowDown":
          e.preventDefault();
          if (stocks().length > 0) {
            const newIndex = Math.min(stocks().length - 1, selectedStockIndex() + 1);
            setSelectedStockIndex(newIndex);
          }
          break;
        case "Enter":
          e.preventDefault();
          const idx = selectedStockIndex();
          if (idx >= 0 && idx < stocks().length) {
            selectStock(stocks()[idx].symbol);
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyboard);

    return () => {
      window.removeEventListener("keydown", handleKeyboard);
    };
  });

  onCleanup(() => {
    if (intervalId) {
      clearInterval(intervalId);
    }
  });

  const loadWatchlists = async () => {
    try {
      const response = await fetch("/api/watchlists");
      const data = await response.json();
      setWatchlists(data.watchlists || {});
      setCurrentWatchlistName(data.current || "My Watchlist");
    } catch (error) {
      console.error("Error loading watchlists:", error);
    }
  };

  const saveWatchlists = async () => {
    try {
      await fetch("/api/watchlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          watchlists: watchlists(),
          current: currentWatchlistName(),
        }),
      });
    } catch (error) {
      console.error("Error saving watchlists:", error);
    }
  };

  const loadWatchlistData = async () => {
    try {
      const response = await fetch(`/api/watchlist?timeframe=${encodeURIComponent(currentTimeframe())}`);
      const data: StockInfo[] = await response.json();
  
      const prevPrices = lastPrices();
      const newPrices: Record<string, number> = {};
      const newDirections: Record<string, boolean> = {};
  
      // Calculate average change percentage
      const validStocks = data.filter(stock => !stock.error);
      const avgChange = validStocks.length > 0
        ? validStocks.reduce((sum, stock) => sum + stock.change_percent, 0) / validStocks.length
        : 0;
      
      const prevAvg = lastAvgChangePercent();
      
      // Detect direction change for average
      if (prevAvg !== undefined && prevAvg !== avgChange) {
        const isUp = avgChange > prevAvg;
        setAvgChangeDirection(isUp);
        
        // Flash animation for average
        const avgEl = document.getElementById("avg-change");
        if (avgEl) {
          const flashClass = isUp ? "flash-up-color" : "flash-down-color";
          
          avgEl.classList.remove("flash-up-color", "flash-down-color");
          void avgEl.offsetWidth; // reflow to restart animation
          avgEl.classList.add(flashClass);
          
          setTimeout(() => {
            avgEl.classList.remove("flash-up-color", "flash-down-color");
          }, 700);
        }
      }
      
      setLastAvgChangePercent(avgChange);
      setAvgChangePercent(avgChange);
  
      for (const stock of data) {
        if (stock.error) continue;
  
        const prevPrice = prevPrices[stock.symbol];
        newPrices[stock.symbol] = stock.price;
  
        if (prevPrice !== undefined && prevPrice !== stock.price) {
          const isUp = stock.price > prevPrice;
          newDirections[stock.symbol] = isUp; // record tick direction
  
          const priceEl = document.getElementById(`price-${stock.symbol}`);
          if (priceEl) {
            const flashClass = isUp ? "flash-up-color" : "flash-down-color";
  
            priceEl.classList.remove("flash-up-color", "flash-down-color");
            void priceEl.offsetWidth; // reflow to restart animation
            priceEl.classList.add(flashClass);
  
            setTimeout(() => {
              priceEl.classList.remove("flash-up-color", "flash-down-color");
            }, 700);
          }
        }
      }
  
      // ✅ Update both signals atomically
      setLastPrices(newPrices);
      setPriceDirections((prev) => ({ ...prev, ...newDirections }));
      setStocks(data);
    } catch (error) {
      console.error("Error loading watchlist data:", error);
    }
  };

  const addStock = async () => {
    const symbol = symbolInput().trim().toUpperCase();
    if (!symbol) {
      showMessage("Please enter a symbol", "error");
      return;
    }

    const currentSymbols = watchlists()[currentWatchlistName()] || [];
    if (currentSymbols.includes(symbol)) {
      showMessage("Symbol already in watchlist", "error");
      return;
    }

    try {
      const response = await fetch(`/api/validate/${symbol}`);
      const data = await response.json();

      if (!data.valid) {
        showMessage("Invalid symbol or no data available", "error");
        return;
      }

      const newWatchlists = { ...watchlists() };
      newWatchlists[currentWatchlistName()] = [...currentSymbols, symbol];
      setWatchlists(newWatchlists);
      await saveWatchlists();

      setSymbolInput("");
      showMessage(`${symbol} added to watchlist`, "success");
      await loadWatchlistData();
    } catch (error) {
      showMessage("Error adding stock", "error");
    }
  };

  const removeStock = async (symbol: string) => {
    const currentSymbols = watchlists()[currentWatchlistName()] || [];
    const newWatchlists = { ...watchlists() };
    newWatchlists[currentWatchlistName()] = currentSymbols.filter((s) => s !== symbol);
    setWatchlists(newWatchlists);
    await saveWatchlists();

    if (currentSymbol() === symbol) {
      setCurrentSymbol(null);
    }

    // Reset chart selection if the removed stock was selected
    if (chartSelection() === symbol) {
      setChartSelection("portfolio");
    }

    showMessage(`${symbol} removed from watchlist`, "success");
    await loadWatchlistData();
  };

  const selectStock = (symbol: string) => {
    setCurrentSymbol(symbol);
    setIsModalOpen(true);
  };

  const changeTimeframe = async () => {
    setLastAvgChangePercent(undefined); // Reset average tracking when timeframe changes
    setAvgChangeDirection(undefined);
    await loadWatchlistData();
  };

  const toggleTheme = () => {
    const newIsDark = !isDark();
    setIsDark(newIsDark);
    document.body.classList.toggle("dark", newIsDark);
    localStorage.setItem("theme", newIsDark ? "dark" : "light");
  };

  const showMessage = (text: string, type: "success" | "error") => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  const startAutoRefresh = () => {
    if (intervalId) {
      clearInterval(intervalId);
    }
    intervalId = window.setInterval(async () => {
      setIsRefreshing(true);
      await loadWatchlistData();
      setTimeout(() => setIsRefreshing(false), 400);
    }, refreshInterval());
  };

  const changeRefreshInterval = (value: number) => {
    setRefreshInterval(value);
    startAutoRefresh();
  };

  const createWatchlist = async () => {
    const name = prompt("New watchlist name");
    if (!name) return;
    if (watchlists()[name]) {
      alert("A watchlist with that name already exists.");
      return;
    }
    const newWatchlists = { ...watchlists(), [name]: [] };
    setWatchlists(newWatchlists);
    setCurrentWatchlistName(name);
    await saveWatchlists();
    await loadWatchlistData();
  };

  const deleteWatchlist = async () => {
    const names = Object.keys(watchlists());
    if (names.length <= 1) {
      alert("At least one watchlist must remain.");
      return;
    }
    if (!confirm(`Delete watchlist "${currentWatchlistName()}"?`)) return;
    
    const newWatchlists = { ...watchlists() };
    delete newWatchlists[currentWatchlistName()];
    setWatchlists(newWatchlists);
    setCurrentWatchlistName(Object.keys(newWatchlists)[0]);
    await saveWatchlists();
    await loadWatchlistData();
  };

  const switchWatchlist = async (name: string) => {
    setCurrentWatchlistName(name);
    setCurrentSymbol(null);
    setChartSelection("portfolio"); // Reset chart to portfolio when switching watchlists
    setLastAvgChangePercent(undefined); // Reset average tracking when switching watchlists
    setAvgChangeDirection(undefined);
    await saveWatchlists(); // persist current selection so server uses it
    await loadWatchlistData();
  };

  // Validate chartSelection against current stock list
  createEffect(() => {
    const currentStocks = stocks();
    const selection = chartSelection();

    // If a stock is selected but no longer exists in the list, reset to portfolio
    if (selection !== "portfolio") {
      const stockExists = currentStocks.some(stock => stock.symbol === selection && !stock.error);
      if (!stockExists) {
        setChartSelection("portfolio");
      }
    }
  });

  return (
    <div class="container">
      <Show when={message()}>
        <div class={`message show ${message()?.type}`}>{message()?.text}</div>
      </Show>

      <div class="topbar">
        <h1>📈 Finance Watchlist</h1>
        <div class="toolbar">
          <select
            class="timeframe-select"
            value={currentWatchlistName()}
            onChange={(e) => switchWatchlist(e.currentTarget.value)}
          >
            <For each={Object.keys(watchlists())}>
              {(name) => <option value={name}>{name}</option>}
            </For>
          </select>

          <select
            class="timeframe-select"
            value={refreshInterval()}
            onChange={(e) => changeRefreshInterval(Number(e.currentTarget.value))}
            title="Auto-refresh interval"
          >
            <option value="1000">1s</option>
            <option value="2000">2s</option>
            <option value="5000">5s</option>
            <option value="10000">10s</option>
            <option value="30000">30s</option>
            <option value="60000">1m</option>
          </select>

          <button class="btn" onClick={createWatchlist}>
            + New
          </button>
          <button class="btn" onClick={deleteWatchlist}>
            Delete
          </button>
          <button class="theme-toggle" onClick={toggleTheme}>
            {isDark() ? "☀️" : "🌙"}
          </button>
        </div>
      </div>

      <div class="add-stock">
        <div class="search-container">
          <input
            type="text"
            placeholder="Enter stock symbol (e.g., AAPL)"
            value={symbolInput()}
            onInput={(e) => setSymbolInput(e.currentTarget.value)}
            onKeyPress={(e) => e.key === "Enter" && addStock()}
          />
          <button onClick={addStock}>Add Stock</button>
        </div>
      </div>

      <div class="watchlist">
        <div class="watchlist-header">
          <div class="watchlist-title-section">
            <h2>{currentWatchlistName()}</h2>
            <Show when={stocks().some(s => !s.error)}>
              <span
                id="avg-change"
                class={`stock-change ${avgChangePercent() >= 0 ? "positive" : "negative"}`}
              >
                Avg: {avgChangePercent() >= 0 ? "+" : ""}{avgChangePercent().toFixed(2)}%
              </span>
            </Show>
          </div>
          <select
            class="timeframe-select"
            value={currentTimeframe()}
            onChange={(e) => {
              setCurrentTimeframe(e.currentTarget.value);
              changeTimeframe();
            }}
          >
            <option value="1d">1 Day</option>
            <option value="1w">1 Week</option>
            <option value="1m">1 Month</option>
            <option value="3m">3 Months</option>
            <option value="6m">6 Months</option>
            <option value="1y">1 Year</option>
            <option value="all">All Time</option>
          </select>
        </div>
        
        <Show when={showSpinner()}>
          <Spinner label="Loading watchlist data..." />
        </Show>


        <Show when={!isLoading() && stocks().length === 0}>
          <div class="loading">No stocks in watchlist. Add some above!</div>
        </Show>

        <For each={stocks()}>
          {(stock) => (
          <div
          class={`stock-item ${currentSymbol() === stock.symbol ? "selected" : ""}`}
          onClick={() => selectStock(stock.symbol)}
        >
          <div class="stock-info">
            <span class="stock-symbol">{stock.symbol}</span>

            {/* Price reflects last tick direction */}
            <span
              id={`price-${stock.symbol}`}
              class={`stock-price ${
                priceDirections()[stock.symbol] === undefined
                  ? stock.change >= 0 // fallback if first load
                    ? "positive"
                    : "negative"
                  : priceDirections()[stock.symbol]
                  ? "positive"
                  : "negative"
              }`}
            >
              ${stock.price.toFixed(2)}
            </span>

            {/* Change reflects overall performance */}
            <span
              class={`stock-change ${
                stock.change_percent >= 0 ? "positive" : "negative"
              }`}
            >
              {stock.change >= 0 ? "+" : ""}
              {stock.change.toFixed(2)} ({stock.change_percent >= 0 ? "+" : ""}
              {stock.change_percent.toFixed(2)}%)
            </span>
          </div>

          <button
            class="remove-btn"
            onClick={(e) => {
              e.stopPropagation();
              removeStock(stock.symbol);
            }}
          >
            Remove
          </button>
        </div>
          )}
        </For>
        {/* average row moved to header */}
      </div>

      {/* Portfolio/Stock chart with dropdown selector */}
      <div class="chart-container">
        <div class="chart-header">
          <h2>{chartSelection() === "portfolio" ? "Portfolio" : chartSelection()}</h2>
          <div style="display: flex; gap: 10px; align-items: center;">
            <select 
              class="timeframe-select" 
              value={chartSelection()}
              onChange={(e) => setChartSelection(e.currentTarget.value)}
            >
              <option value="portfolio">Portfolio</option>
              <For each={stocks().filter(s => !s.error)}>
                {(stock) => (
                  <option value={stock.symbol}>{stock.symbol}</option>
                )}
              </For>
            </select>
            <select 
              class="timeframe-select" 
              value={portfolioDays()}
              onChange={(e) => setPortfolioDays(Number(e.currentTarget.value))}
            >
              <option value={1}>1D</option>
              <option value={7}>1W</option>
              <option value={30}>1M</option>
              <option value={90}>3M</option>
              <option value={180}>6M</option>
              <option value={365}>1Y</option>
              <option value={1825}>5Y</option>
              <option value={-1}>All</option>
            </select>
          </div>
        </div>
        <div class="chart-wrapper">
          <Show when={chartSelection() === "portfolio"}>
            <PortfolioChart
              days={portfolioDays()}
              onChangeDays={setPortfolioDays}
              isDark={isDark()}
              hideHeader={true}
              watchlistName={currentWatchlistName()}
            />
          </Show>
          <Show when={chartSelection() !== "portfolio"} keyed>
            <StockChart
              symbol={chartSelection()}
              days={portfolioDays()}
              onChangeDays={setPortfolioDays}
              isDark={isDark()}
              hideHeader={true}
            />
          </Show>
        </div>
      </div>

      {/* Analytics Dashboard */}
      <AnalyticsDashboard isDark={isDark()} watchlistName={currentWatchlistName()} />

      {/* Stock chart modal */}
      <Show when={isModalOpen()}>
        <div class="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div class="modal-content" onClick={(e) => e.stopPropagation()}>
            <div class="modal-header">
              <h3>{currentSymbol()}</h3>
              <div style="display:flex; gap:8px; align-items:center;">
                <select 
                  class="timeframe-select" 
                  value={modalTimeframe()} 
                  onChange={(e) => {
                    const tf = e.currentTarget.value;
                    setModalTimeframe(tf);
                    // Convert timeframe to days for chart
                    const daysMap: Record<string, number> = {
                      '1d': 1,
                      '1w': 7,
                      '1m': 30,
                      '3m': 90,
                      '6m': 180,
                      '1y': 365,
                      '5y': 1825,
                      'all': -1
                    };
                    setCurrentDays(daysMap[tf] || 30);
                  }}
                >
                  <option value="1d">1D</option>
                  <option value="1w">1W</option>
                  <option value="1m">1M</option>
                  <option value="3m">3M</option>
                  <option value="6m">6M</option>
                  <option value="1y">1Y</option>
                  <option value="5y">5Y</option>
                  <option value="all">All</option>
                </select>
                <button class="close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
              </div>
            </div>
            <div class="modal-body">
              <StockChart
                symbol={currentSymbol()}
                days={modalTimeframe() === '1d' ? 1 : modalTimeframe() === '1w' ? 7 : modalTimeframe() === '1m' ? 30 : modalTimeframe() === '3m' ? 90 : modalTimeframe() === '6m' ? 180 : modalTimeframe() === '1y' ? 365 : modalTimeframe() === '5y' ? 1825 : -1}
                onChangeDays={(d) => {
                  // Map days back to timeframe string
                  const daysToTf: Record<number, string> = {
                    1: '1d', 7: '1w', 30: '1m', 90: '3m', 180: '6m', 365: '1y', 1825: '5y'
                  };
                  setModalTimeframe(daysToTf[d] || '1m');
                  setCurrentDays(d);
                }}
                isDark={isDark()}
                hideHeader={true}
              />
            </div>
          </div>
        </div>
      </Show>

      {/* Keyboard Shortcuts Modal */}
      <KeyboardShortcuts isOpen={showShortcuts()} onClose={() => setShowShortcuts(false)} />
    </div>
  );
}
