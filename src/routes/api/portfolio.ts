import { json } from "@solidjs/router";
import { APIEvent } from "@solidjs/start/server";
import { getTimeSeriesForTimeframe, loadWatchlists } from "~/lib/stock-api";

export async function GET({ request }: APIEvent) {
  const url = new URL(request.url);
  const timeframe = (url.searchParams.get('timeframe') || '1m').toLowerCase();

  const { watchlists, current } = await loadWatchlists();
  const symbols: string[] = watchlists[current] || [];
  if (!symbols.length) return json([]);

  // Fetch series for each symbol
  const seriesList = await Promise.all(symbols.map(s => getTimeSeriesForTimeframe(s, timeframe)));
  // Align by index using shortest length to avoid sparse alignment
  const minLen = Math.min(...seriesList.map(s => s.length));
  if (minLen === 0) return json([]);

  // Build equal-weighted index starting at 100
  const bases = seriesList.map(s => s[0].price);
  const points = [] as { date: string; value: number }[];
  for (let i = 0; i < minLen; i++) {
    const t = seriesList[0][i].t; // assume roughly aligned cadence
    let avgPct = 0;
    for (let k = 0; k < seriesList.length; k++) {
      const price = seriesList[k][i].price;
      const base = bases[k] || price;
      const pct = base === 0 ? 0 : (price - base) / base; // relative change
      avgPct += pct;
    }
    avgPct = avgPct / seriesList.length;
    const indexValue = 100 * (1 + avgPct);
    const label = timeframe === '1d'
      ? new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(t * 1000))
      : new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t * 1000));
    points.push({ date: label, value: Math.round(indexValue * 100) / 100 });
  }

  return json(points);
}


