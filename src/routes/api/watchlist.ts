import { json } from "@solidjs/router";
import { APIEvent } from "@solidjs/start/server";
import { getCurrentWatchlistSymbols, getStockInfo } from "~/lib/stock-api"; // Assume you add this helper

export async function GET({ request }: APIEvent) {
  // Load current watchlist symbols internally (no client body needed)
  const symbols = await getCurrentWatchlistSymbols();
  const url = new URL(request.url);
  const timeframe = (url.searchParams.get('timeframe') || '1d').toLowerCase();

  if (!symbols.length) {
    return json([]); // Empty watchlist
  }

  const stocks = await Promise.all(
    symbols.map((symbol: string) => getStockInfo(symbol, timeframe))
  );

  return json(stocks);
}

export async function POST({ request }: APIEvent) {
  // Keep for optional explicit calls (e.g., client sends custom symbols/timeframe)
  const body = await request.json();
  const symbols = body.symbols || [];
  const timeframe = body.timeframe || '1d';

  const stocks = await Promise.all(
    symbols.map((symbol: string) => getStockInfo(symbol, timeframe))
  );

  return json(stocks);
}