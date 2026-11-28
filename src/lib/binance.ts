import { binanceConfig } from "./config";
import { httpFetch } from "./http";
import type { MarketType } from "./types";

export interface SymbolInfo {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  market: MarketType;
  status: string;
}

let spotCache: SymbolInfo[] | null = null;
let futuresCache: SymbolInfo[] | null = null;
let spotCacheAt = 0;
let futuresCacheAt = 0;
const CACHE_TTL = 10 * 60 * 1000;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await httpFetch(url);
  if (!res.ok) throw new Error(`Binance API ${res.status}: ${url}`);
  return res.json() as Promise<T>;
}

export async function listSymbols(market: MarketType): Promise<SymbolInfo[]> {
  const now = Date.now();
  if (market === "spot") {
    if (spotCache && now - spotCacheAt < CACHE_TTL) return spotCache;
    const data = await fetchJson<{
      symbols: Array<{
        symbol: string;
        baseAsset: string;
        quoteAsset: string;
        status: string;
      }>;
    }>(`${binanceConfig.spotRest}/api/v3/exchangeInfo`);
    spotCache = data.symbols
      .filter((s) => s.status === "TRADING" && s.quoteAsset === "USDT")
      .map((s) => ({
        symbol: s.symbol,
        baseAsset: s.baseAsset,
        quoteAsset: s.quoteAsset,
        market: "spot" as const,
        status: s.status,
      }))
      .sort((a, b) => a.symbol.localeCompare(b.symbol));
    spotCacheAt = now;
    return spotCache;
  }

  if (futuresCache && now - futuresCacheAt < CACHE_TTL) return futuresCache;
  const data = await fetchJson<{
    symbols: Array<{
      symbol: string;
      baseAsset: string;
      quoteAsset: string;
      status: string;
      contractType: string;
    }>;
  }>(`${binanceConfig.futuresRest}/fapi/v1/exchangeInfo`);
  futuresCache = data.symbols
    .filter(
      (s) =>
        s.status === "TRADING" &&
        s.quoteAsset === "USDT" &&
        s.contractType === "PERPETUAL"
    )
    .map((s) => ({
      symbol: s.symbol,
      baseAsset: s.baseAsset,
      quoteAsset: s.quoteAsset,
      market: "futures" as const,
      status: s.status,
    }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
  futuresCacheAt = now;
  return futuresCache;
}

export async function fetchPrice(
  symbol: string,
  market: MarketType
): Promise<number> {
  if (market === "spot") {
    const data = await fetchJson<{ price: string }>(
      `${binanceConfig.spotRest}/api/v3/ticker/price?symbol=${symbol.toUpperCase()}`
    );
    return Number(data.price);
  }
  const data = await fetchJson<{ symbol: string; price: string }>(
    `${binanceConfig.futuresRest}/fapi/v1/ticker/price?symbol=${symbol.toUpperCase()}`
  );
  return Number(data.price);
}

/** bookTicker 更新频率高于 trade，延迟更低，适合盯盘/触价 */
export function streamUrl(market: MarketType, symbols: string[]): string {
  const streams = symbols
    .map((s) => `${s.toLowerCase()}@bookTicker`)
    .join("/");
  if (market === "spot") {
    return `${binanceConfig.spotWs}/stream?streams=${streams}`;
  }
  return `${binanceConfig.futuresWs}/stream?streams=${streams}`;
}
