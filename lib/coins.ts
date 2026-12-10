// Tracked crypto coins and the trailing-stop calculator.
//
// Prices come ONLY from Yahoo Finance (lib/yahoo-crypto.ts). CoinGecko
// was removed 10 Dec 2026: its API is rate-limited from Vercel's shared
// egress IP even with a demo key, so every crypto endpoint was already
// falling back to Yahoo - now Yahoo is the single source, no fallback.

export const TRACKED_COINS = {
  bitcoin:  { id: "bitcoin",  symbol: "BTC", name: "Bitcoin",  color: "#f7931a" },
  ethereum: { id: "ethereum", symbol: "ETH", name: "Ethereum", color: "#627eea" },
  solana:   { id: "solana",   symbol: "SOL", name: "Solana",   color: "#9945ff" },
  binancecoin: { id: "binancecoin", symbol: "BNB", name: "BNB", color: "#f0b90b" },
  hyperliquid: { id: "hyperliquid", symbol: "HYPE", name: "Hyperliquid", color: "#2dd4bf" },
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
  // Price source. Yahoo is the only source now (lib/yahoo-crypto.ts).
  // When source is "yahoo", `ath` holds the 52-WEEK high, not the
  // all-time high - see ath_is_52w_high.
  source?: "yahoo"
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
