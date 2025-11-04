import { json } from "@solidjs/router";
import { APIEvent } from "@solidjs/start/server";
import { loadWatchlists, saveWatchlists } from "~/lib/stock-api";

export async function GET() {
  const data = await loadWatchlists();
  return json(data);
}

export async function POST({ request }: APIEvent) {
  const body = await request.json();
  const watchlists = body.watchlists || {};
  const current = body.current || Object.keys(watchlists)[0] || "My Watchlist";
  
  await saveWatchlists({ watchlists, current });
  return json({ ok: true });
}
