// CoinGecko Free API client.
// Rate limit: 30 calls/minute on free tier (higher with a free demo key:
// set COINGECKO_API_KEY in Vercel, sent as x-cg-demo-api-key).
// NOTE: Hyperliquid's CoinGecko id is "hyperliquid" - "hyperliquid-spot"
// returns no data (404 on OHLC), so do not use that id.
// Redeploy trigger (2026-12-04): COINGECKO_API_KEY is set in Vercel
// (Production) - rebuild so the runtime picks it up. No code change.

const BASE = "https://api.coingecko.com/api/v3"

const CG_HEADERS: Record<string, string> = {
  Accept: "application/json",
  ...(process.env.COINGECKO_API_KEY ? { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY } : {}),
}

export const TRACKED_COINS = {
  bitcoin:  { id: "bitcoin",  symbol: "BTC", name: "Bitcoin",  color: "#f7931a" },
  ethereum: { id: "ethereum", symbol: "ETH", name: "Ethereum", color: "#627eea" },
  solana:   { id: "solana",   symbol: "SOL", name: "Solana",   color: "#9945ff" },
  binancecoin: { id: "binancecoin", symbol: "BNB", name: "BNB", color: "#f0b90b" },
  hyperliquid: { id: "hyperliquid", symbol: "HYPE", name: "Hyperliquid", color: "#2dd4bf" },
  uniswap:  { id: "uniswap",  symbol: "UNI", name: "Uniswap",  color: "#ff007a" },
  aave:     { id: "aave",     symbol: "AAVE", name: "Aave",     color: "#b6509e" },
  astar:    { id: "astar",    symbol: "ASTR", name: "Astar",    color: "#f59e0b" },
} as const

export type CoinId = keyof typeof TRACKED_COINS

export interface CoinPrice {
  id: CoinId
  symbol: string
  name: string
  current_price: number
  price_change_24h: number
  price_change_percentage_24h: number
  high_24h: number
  low_24h: number
  market_cap: number
  ath: number
  ath_date: string
  ath_change_percentage: number
  last_updated: string
  // Price source. CoinGecko is primary; "yahoo" means this row came from
  // the Yahoo Finance fallback (lib/yahoo-crypto.ts) because CoinGecko
  // failed. When source is "yahoo", `ath` holds the 52-WEEK high, not the
  // all-time high - see ath_is_52w_high.
  source?: "coingecko" | "yahoo"
  ath_is_52w_high?: boolean
}

export interface OHLCData {
  time: number    // unix timestamp (seconds)
  open: number
  high: number
  low: number
  close: number
}

export interface PricePoint {
  timestamp: number
  price: number
}

// Fetch current prices for all tracked coins
export async function fetchCoinPrices(): Promise<CoinPrice[]> {
  const ids = Object.keys(TRACKED_COINS).join(",")
  const url = `${BASE}/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h`
  
  const res = await fetch(url, { headers: CG_HEADERS, next: { revalidate: 60 } })
  if (!res.ok) throw new Error(`CoinGecko error: ${res.status}`)
  return res.json()
}

// Fetch OHLC data for trailing stop calculation
// days: 1, 7, 14, 30, 90, 180, 365
export async function fetchCoinOHLC(coinId: CoinId, days: number = 30): Promise<OHLCData[]> {
  const url = `${BASE}/coins/${coinId}/ohlc?vs_currency=usd&days=${days}`
  const res = await fetch(url, { headers: CG_HEADERS, next: { revalidate: 300 } })
  if (!res.ok) throw new Error(`CoinGecko OHLC error: ${res.status}`)
  
  const raw: [number, number, number, number, number][] = await res.json()
  return raw.map(([time, open, high, low, close]) => ({
    time: Math.floor(time / 1000), // convert to seconds
    open, high, low, close
  }))
}

// Fetch price history (for chart)
export async function fetchPriceHistory(coinId: CoinId, days: number = 30): Promise<PricePoint[]> {
  const url = `${BASE}/coins/${coinId}/market_chart?vs_currency=usd&days=${days}&interval=daily`
  const res = await fetch(url, { headers: CG_HEADERS, next: { revalidate: 300 } })
  if (!res.ok) throw new Error(`CoinGecko history error: ${res.status}`)
  
  const data: { prices: [number, number][] } = await res.json()
  return data.prices.map(([timestamp, price]) => ({
    timestamp: Math.floor(timestamp / 1000),
    price
  }))
}

// ============================================================
// Trailing Stop Calculator
// ============================================================

export interface TrailingStopResult {
  coinId: CoinId
  symbol: string
  currentPrice: number
  localHigh: number
  localHighDate: string
  trailingStops: {
    percent: 5 | 10 | 15
    stopPrice: number
    distancePercent: number
    triggered: boolean
  }[]
  daysFromHigh: number
  drawdownFromHigh: number
}

export function calculateTrailingStop(
  coinId: CoinId,
  ohlcData: OHLCData[],
  currentPrice: number
): TrailingStopResult {
  const coin = TRACKED_COINS[coinId]
  
  // Find local high (highest close in the dataset)
  let localHigh = 0
  let localHighTime = 0
  
  for (const candle of ohlcData) {
    if (candle.high > localHigh) {
      localHigh = candle.high
      localHighTime = candle.time
    }
  }

  const now = Date.now() / 1000
  const daysFromHigh = Math.floor((now - localHighTime) / 86400)
  const drawdownFromHigh = ((currentPrice - localHigh) / localHigh) * 100

  const stopPercents = [5, 10, 15] as const
  const trailingStops = stopPercents.map(percent => {
    const stopPrice = localHigh * (1 - percent / 100)
    const distancePercent = currentPrice > 0 ? ((currentPrice - stopPrice) / currentPrice) * 100 : 0
    return {
      percent,
      stopPrice,
      distancePercent,
      triggered: currentPrice <= stopPrice
    }
  })

  return {
    coinId,
    symbol: coin.symbol,
    currentPrice,
    localHigh,
    localHighDate: new Date(localHighTime * 1000).toLocaleDateString("en-US"),
    trailingStops,
    daysFromHigh,
    drawdownFromHigh
  }
}

