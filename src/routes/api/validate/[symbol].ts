import { json } from "@solidjs/router";
import { APIEvent } from "@solidjs/start/server";
import { validateSymbol } from "~/lib/stock-api";

export async function GET({ params }: APIEvent) {
  const symbol = params.symbol;
  const valid = await validateSymbol(symbol.toUpperCase());
  return json({ valid });
}
