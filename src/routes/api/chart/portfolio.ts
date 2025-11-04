import { json } from "@solidjs/router";
import { APIEvent } from "@solidjs/start/server";
import { getChartData, loadWatchlists } from "~/lib/stock-api";

interface ChartDataPoint { date: string; price: number }

export async function GET({ request }: APIEvent) {
  const url = new URL(request.url);
  const days = parseInt(url.searchParams.get('days') || '30');

  const { watchlists, current } = await loadWatchlists();
  const symbols: string[] = watchlists[current] || [];
  if (!symbols.length) return json([]);

  const seriesList = await Promise.all(symbols.map(async (s) => ({
    symbol: s,
    data: await getChartData(s, days)
  })));

  // Build index of labels common across the majority of series
  const labelCount: Record<string, number> = {};
  for (const s of seriesList) {
    for (const pt of s.data) labelCount[pt.date] = (labelCount[pt.date] || 0) + 1;
  }
  const minRequired = Math.max(1, Math.floor(seriesList.length * 0.6));
  const labels = Object.keys(labelCount).filter((l) => labelCount[l] >= minRequired).sort((a,b) => a.localeCompare(b));

  // Map symbol -> first price for normalization
  const firstPriceBySymbol: Record<string, number> = {};
  for (const s of seriesList) {
    const first = s.data.find((d) => d.price != null)?.price;
    if (first && first > 0) firstPriceBySymbol[s.symbol] = first;
  }

  const result: ChartDataPoint[] = [];
  for (const label of labels) {
    let sum = 0;
    let count = 0;
    for (const s of seriesList) {
      const first = firstPriceBySymbol[s.symbol];
      if (!first) continue;
      const pt = s.data.find((d) => d.date === label);
      if (!pt) continue;
      const normalized = (pt.price / first) * 100;
      sum += normalized;
      count += 1;
    }
    if (count > 0) {
      result.push({ date: label, price: Math.round((sum / count) * 100) / 100 });
    }
  }

  return json(result);
}


