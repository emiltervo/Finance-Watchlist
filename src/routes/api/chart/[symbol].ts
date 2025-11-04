import { json } from "@solidjs/router";
import { APIEvent } from "@solidjs/start/server";
import { getChartData } from "~/lib/stock-api";

export async function GET({ params, request }: APIEvent) {
  const symbol = params.symbol;
  const url = new URL(request.url);
  const days = parseInt(url.searchParams.get('days') || '30');
  const ohlcv = url.searchParams.get('ohlcv') === 'true';

  const data = ohlcv
    ? await getChartData(symbol.toUpperCase(), days, true)
    : await getChartData(symbol.toUpperCase(), days);
  return json(data);
}
