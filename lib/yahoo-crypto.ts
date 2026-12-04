// Yahoo Finance fallback for crypto prices.
//
// CoinGecko is the PRIMARY source everywhere. Yahoo is used ONLY when a
// CoinGecko request fails after its retries - Vercel's shared egress IP
// is rate-limited by CoinGecko even with a demo key (Dec 2026), while
// Yahoo Finance chart requests work fine from the same runtime.
//
// Ticker mapping verified live 4 Dec 2026 (query1.finance.yahoo.com
// /v8/finance/chart/{ticker}?interval=1d&range=1d returns
// meta.regularMarketPrice for all 8):
//   bitcoin BTC-USD, ethereum ETH-USD, solana SOL-USD,
//   binancecoin BNB-USD, aave AAVE-USD, astar ASTR-USD
//   hyperliquid HYPE32196-USD, uniswap UNI7083-USD
// NOTE: plain HYPE-USD / UNI-USD return "Not Found" on Yahoo - those two
// coins only exist under Yahoo's numeric crypto ids. If Yahoo ever
// renames/delists one of these tickers, that coin is simply omitted from
// the fallback (never priced from a wrong symbol, never invented).

import { fetchWithRetry } from "./fetch-retry"
import { TRACKED_COINS, type CoinId, type CoinPrice, type OHLCData, type PricePoint } from "./coingecko"

const YAHOO_BASE = "https://query1.finance.yahoo.com/v8/finance/chart"

export const YAHOO_CRYPTO_TICKERS: Record<CoinId, string> = {
  bitcoin: "BTC-USD",
  ethereum: "ETH-USD",
  solana: "SOL-USD",
  binancecoin: "BNB-USD",
  hyperliquid: "HYPE32196-USD",
  uniswap: "UNI7083-USD",
  aave: "AAVE-USD",
  astar: "ASTR-USD",
}

interface YahooChartMeta {
  regularMarketPrice?: number
  chartPreviousClose?: number
  regularMarketDayHigh?: number
  regularMarketDayLow?: number
  regularMarketTime?: number
  fiftyTwoWeekHigh?: number
}

interface YahooChartResult {
  meta?: YahooChartMeta
  timestamp?: number[]
  indicators?: {
    quote?: {
      open?: (number | null)[]
      high?: (number | null)[]
      low?: (number | null)[]
      close?: (number | null)[]
    }[]
  }
}

async function fetchYahooChart(ticker: string, interval: string, range: string): Promise<YahooChartResult | null> {
  let res: Response
  try {
    res = await fetchWithRetry(`${YAHOO_BASE}/${ticker}?interval=${interval}&range=${range}`, {
      cache: "no-store",
    })
  } catch {
    return null
  }
  if (!res.ok) return null
  try {
    const data = await res.json()
    return (data?.chart?.result?.[0] ?? null) as YahooChartResult | null
  } catch {
    return null
  }
}

// Current price for one coin, shaped like a CoinGecko CoinPrice.
// Honesty notes:
// - 24h change is vs chartPreviousClose (yesterday's close, range=1d),
//   the same basis Yahoo uses for its own daily change.
// - Yahoo's chart endpoint publishes NO market cap and NO all-time high,
//   so market_cap is 0 (unknown, not zero value) and `ath` holds the
//   52-WEEK high, flagged by ath_is_52w_high - it must never be presented
//   as ATH. Consumers switch highLabel to "52W High" for source=yahoo.
// - last_updated comes from Yahoo's regularMarketTime.
export async function fetchYahooCryptoPrice(coinId: CoinId): Promise<CoinPrice | null> {
  const result = await fetchYahooChart(YAHOO_CRYPTO_TICKERS[coinId], "1d", "1d")
  const meta = result?.meta
  const price = meta?.regularMarketPrice
  if (typeof price !== "number") return null

  const prevClose = meta?.chartPreviousClose
  const change = typeof prevClose === "number" && prevClose > 0 ? price - prevClose : 0
  const changePct = typeof prevClose === "number" && prevClose > 0 ? (change / prevClose) * 100 : 0
  const fiftyTwoWeekHigh = meta?.fiftyTwoWeekHigh
  const info = TRACKED_COINS[coinId]

  return {
    id: coinId,
    symbol: info.symbol,
    name: info.name,
    current_price: price,
    price_change_24h: change,
    price_change_percentage_24h: changePct,
    high_24h: meta?.regularMarketDayHigh ?? price,
    low_24h: meta?.regularMarketDayLow ?? price,
    market_cap: 0,
    ath: typeof fiftyTwoWeekHigh === "number" ? fiftyTwoWeekHigh : price,
    ath_date: "",
    ath_change_percentage:
      typeof fiftyTwoWeekHigh === "number" && fiftyTwoWeekHigh > 0
        ? ((price - fiftyTwoWeekHigh) / fiftyTwoWeekHigh) * 100
        : 0,
    last_updated: meta?.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : new Date().toISOString(),
    source: "yahoo",
    ath_is_52w_high: true,
  }
}

// All 8 coins in parallel, one Yahoo request per ticker. Coins whose
// ticker fails are omitted (never invented); the caller decides whether
// an empty result is a 503.
export async function fetchYahooCryptoPrices(): Promise<CoinPrice[]> {
  const results = await Promise.all(
    (Object.keys(TRACKED_COINS) as CoinId[]).map((id) => fetchYahooCryptoPrice(id))
  )
  return results.filter((c): c is CoinPrice => c !== null)
}

// Daily OHLC + daily closes for one coin (90 days), same shape as the
// CoinGecko history endpoint returns: { ohlc, prices }.
export async function fetchYahooCryptoHistory(
  coinId: CoinId
): Promise<{ ohlc: OHLCData[]; prices: PricePoint[] } | null> {
  const result = await fetchYahooChart(YAHOO_CRYPTO_TICKERS[coinId], "1d", "90d")
  const timestamps = result?.timestamp ?? []
  const quote = result?.indicators?.quote?.[0] ?? {}
  const opens = quote.open ?? []
  const highs = quote.high ?? []
  const lows = quote.low ?? []
  const closes = quote.close ?? []

  const ohlc: OHLCData[] = []
  const prices: PricePoint[] = []
  for (let i = 0; i < timestamps.length; i++) {
    const close = closes[i]
    if (typeof close !== "number") continue
    const open = typeof opens[i] === "number" ? (opens[i] as number) : close
    const high = typeof highs[i] === "number" ? (highs[i] as number) : close
    const low = typeof lows[i] === "number" ? (lows[i] as number) : close
    ohlc.push({ time: timestamps[i], open, high, low, close })
    prices.push({ timestamp: timestamps[i], price: close })
  }
  if (ohlc.length === 0) return null
  return { ohlc, prices }
}
