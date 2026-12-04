import { NextResponse } from "next/server"
import {
  SECTOR_ATH_REFERENCE, SECTOR_ICONS, SECTOR_SHORT_NAMES,
  TARGET_ICONS, TARGET_DESCRIPTIONS, TARGET_ATH_REFERENCE, STATIC_MARKET_CAPS,
  calcDrawdownPct, getFibPrices, getFibZone, calculateEMA, calculateRSI,
} from "@/lib/dashboard-data"
import { fetchWithRetry } from "@/lib/fetch-retry"
import { YAHOO_CRYPTO_TICKERS, fetchYahooCryptoPrices } from "@/lib/yahoo-crypto"

export const revalidate = 60

const COIN_ICONS: Record<string, string> = {
  bitcoin: "₿",
  ethereum: "♦",
  solana: "◎",
  binancecoin: "⬡",
  hyperliquid: "💧",
  uniswap: "🦄",
  aave: "👻",
  astar: "✶",
}

const ETF_TICKERS = ["IXN", "IXG", "RXI", "IXP", "EXI", "IXC", "KXI", "PICK", "IXJ", "JXI", "REET", "GLDM", "USDTHB=X"]
const TARGET_TICKERS = ["AAPL", "GOOG", "TSM", "AMD", "VOO", "QQQM", "SMH", "AVUV", "SCHD", "VXUS", "VWO"]

interface SparklinePoint {
  t: number
  p: number
}

interface YahooMeta {
  regularMarketPrice?: number
  fiftyTwoWeekHigh?: number
}

interface YahooResult {
  meta: YahooMeta
  timestamp?: number[]
  indicators?: { quote: { close?: (number | null)[] }[] }
}

async function safeFetch<T>(url: string, timeout = 8000): Promise<T | null> {
  try {
    const ctrl = new AbortController()
    const id = setTimeout(() => ctrl.abort(), timeout)
    // Up to 3 attempts on 5xx/429/network errors so a single Yahoo blip
    // does not silently drop an asset to its static reference price.
    const res = await fetchWithRetry(url, { signal: ctrl.signal, next: { revalidate: 60 } })
    clearTimeout(id)
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

function extractSparkline(result: YahooResult): SparklinePoint[] {
  const ts = result.timestamp
  const closes = result.indicators?.quote?.[0]?.close
  if (!ts || !closes) return []
  return ts.map((t, i) => ({ t, p: closes[i] ?? 0 })).filter((pt) => pt.p > 0)
}

/* ---------- Crypto (CoinGecko for live metadata + Yahoo Finance for history) ---------- */

const CG_HEADERS: Record<string, string> = {
  Accept: "application/json",
  ...(process.env.COINGECKO_API_KEY ? { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY } : {}),
}

async function fetchCryptoPrices() {
  // CoinGecko id for Hyperliquid is "hyperliquid" ("hyperliquid-spot"
  // returns no data), verified live Dec 2026.
  const ids = "bitcoin,ethereum,solana,binancecoin,hyperliquid,uniswap,aave,astar"
  try {
    const res = await fetchWithRetry(
      `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h,7d`,
      { headers: CG_HEADERS, next: { revalidate: 60 } }
    )
    if (!res.ok) return null
    return res.json() as Promise<Record<string, unknown>[]>
  } catch {
    return null
  }
}

async function fetchCryptoWeeklyData(coinId: string) {
  try {
    // Use the verified Yahoo ticker mapping (lib/yahoo-crypto.ts):
    // plain "UNI-USD" / "HYPE-USD" return Not Found on Yahoo, so the
    // old `${symbol}-USD` construction silently dropped UNI/HYPE weekly
    // data (null EMA/RSI/sparkline) for those two coins.
    const ticker = YAHOO_CRYPTO_TICKERS[coinId as keyof typeof YAHOO_CRYPTO_TICKERS] ?? `${coinId}-USD`
    const data = await safeFetch<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1wk&range=5y`)
    const result = data?.chart?.result?.[0]
    if (!result) return null

    const fullSparkline = extractSparkline(result)
    const prices = fullSparkline.map((pt) => pt.p)
    const ema50 = calculateEMA(prices, 50)
    const ema200 = calculateEMA(prices, 200)
    const rsi = calculateRSI(prices, 14)

    return {
      sparkline: fullSparkline.slice(-52), // Last 52 weeks
      ema50: ema50 ? +ema50.toFixed(2) : null,
      ema200: ema200 ? +ema200.toFixed(2) : null,
      rsi: rsi ? +rsi.toFixed(1) : null,
    }
  } catch {
    return null
  }
}

/* ---------- Yahoo Finance General Asset Fetcher ---------- */

async function fetchYahooAsset(ticker: string) {
  const [weeklyData, historyData] = await Promise.all([
    safeFetch<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1wk&range=5y`),
    safeFetch<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1mo&range=max`)
  ])

  const weeklyResult = weeklyData?.chart?.result?.[0]
  const historyResult = historyData?.chart?.result?.[0]
  if (!weeklyResult?.meta?.regularMarketPrice) return null

  // Calculate ATH from monthly history using close prices only (Yahoo Finance closes are pre-split adjusted)
  const timestamps: number[] = historyResult?.timestamp ?? []
  const indicators = historyResult?.indicators ?? {}
  const quote = indicators.quote?.[0] ?? {}
  const closes: (number | null)[] = quote.close ?? []

  let athVal = 0
  let athTime = 0

  for (let i = 0; i < timestamps.length; i++) {
    const t = timestamps[i]
    const c = closes[i] ?? 0
    if (c > athVal) {
      athVal = c
      athTime = t
    }
  }

  const athDate = athTime > 0 
    ? new Date(athTime * 1000).toISOString().slice(0, 7) // "YYYY-MM"
    : "N/A"

  // Ensure current 52W High from weekly data is also counted if it exceeds monthly ATH
  const fiftyTwoWeekHigh = weeklyResult.meta.fiftyTwoWeekHigh ?? weeklyResult.meta.regularMarketPrice ?? 0
  const finalAth = Math.max(athVal, fiftyTwoWeekHigh)
  const finalAthDate = athDate !== "N/A" ? athDate : "Last 52w"

  const fullSparkline = extractSparkline(weeklyResult)
  const prices = fullSparkline.map((pt) => pt.p)
  const ema50 = calculateEMA(prices, 50)
  const ema200 = calculateEMA(prices, 200)
  const rsi = calculateRSI(prices, 14)

  return {
    currentPrice: weeklyResult.meta.regularMarketPrice,
    ath: finalAth,
    athDate: finalAthDate,
    sparkline: fullSparkline.slice(-52), // Return last 52 weeks (1 year of weekly sparkline)
    ema50: ema50 ? +ema50.toFixed(2) : null,
    ema200: ema200 ? +ema200.toFixed(2) : null,
    rsi: rsi ? +rsi.toFixed(1) : null,
  }
}

/* ---------- DCA Multiplier Decision Logic ---------- */

function calculateDCAMultiplier(
  currentPrice: number,
  drawdownPct: number,
  ema200: number | null,
  rsi: number | null
): { multiplier: number; status: string } {
  let score = 1.0 // Base Multiplier

  // Rule 1: RSI Overbought/Oversold
  if (rsi !== null) {
    if (rsi <= 35) score += 0.5
    else if (rsi <= 45) score += 0.2
    else if (rsi >= 70) score -= 0.5
    else if (rsi >= 65) score -= 0.2
  }

  // Rule 2: Fibo / Drawdown
  if (drawdownPct >= 61.8) score += 0.3
  else if (drawdownPct >= 50.0) score += 0.1
  else if (drawdownPct <= 15.0) score -= 0.2

  // Rule 3: Weekly EMA 200 Discount
  if (ema200 !== null && currentPrice < ema200) {
    score += 0.2
  }

  // Clamp multiplier between 0.5x and 2.0x
  const multiplier = Math.max(0.5, Math.min(2.0, +score.toFixed(1)))

  let status = "Normal DCA"
  if (multiplier >= 1.7) status = "Max Accumulate"
  else if (multiplier >= 1.2) status = "Accumulate"
  else if (multiplier < 0.9) status = "Scale Back"

  return { multiplier, status }
}

/* ---------- Main ---------- */

export async function GET() {
  // 1. Target Accumulation Assets via Yahoo Finance (parallel)
  const targetResults = await Promise.allSettled(TARGET_TICKERS.map(fetchYahooAsset))

  const targetAssets = TARGET_TICKERS.map((ticker, idx) => {
    const resItem = targetResults[idx]
    const yahoo = resItem.status === "fulfilled" ? resItem.value : null
    const ref = TARGET_ATH_REFERENCE[ticker]

    const currentPrice = yahoo?.currentPrice ?? ref?.currentPrice ?? 0
    const high = yahoo?.ath ?? ref?.ath ?? 0
    const drawdownPct = calcDrawdownPct(currentPrice, high)
    const sparkline = yahoo?.sparkline ?? []
    const ema50 = yahoo?.ema50 ?? null
    const ema200 = yahoo?.ema200 ?? null
    const rsi = yahoo?.rsi ?? null

    const { multiplier, status } = calculateDCAMultiplier(currentPrice, drawdownPct, ema200, rsi)

    return {
      ticker,
      name: TARGET_DESCRIPTIONS[ticker] ?? ticker,
      icon: TARGET_ICONS[ticker] ?? "📊",
      currentPrice,
      referenceHigh: high,
      highLabel: "ATH",
      refAth: null,
      refAthDate: null,
      athDate: yahoo ? yahoo.athDate : (ref?.athDate ?? "N/A"),
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(high),
      sparkline,
      ema50,
      ema200,
      rsi,
      dcaMultiplier: multiplier,
      dcaStatus: status,
      source: yahoo ? "live" : "reference",
      marketCap: STATIC_MARKET_CAPS[ticker] ?? 0,
    }
  })

  // 2. Live Crypto prices & Metadata from CoinGecko (primary)
  const cryptoRaw = await fetchCryptoPrices()
  const cgCoins: any[] = Array.isArray(cryptoRaw) ? cryptoRaw : []

  // Fallback: Yahoo Finance, only for coins CoinGecko did not price.
  // (All of them when CoinGecko is down from Vercel, or just the missing
  // ones on a partial response.) Yahoo rows carry source "yahoo" and
  // their `ath` is the 52-week high, NOT the all-time high - see
  // lib/yahoo-crypto.ts - so they get highLabel "52W High" below.
  const cgIds = new Set(cgCoins.map((c) => c.id as string))
  const yahooCoins: any[] = cgIds.size < 8 ? await fetchYahooCryptoPrices() : []
  const yahooFallbackIds = new Set<string>()
  const cryptoCoins: any[] = [...cgCoins]
  for (const y of yahooCoins) {
    if (!cgIds.has(y.id as string)) {
      cryptoCoins.push(y)
      yahooFallbackIds.add(y.id as string)
    }
  }

  // 3. Crypto weekly historical charts (parallel)
  const cryptoWeeklyResults = await Promise.all(
    cryptoCoins.map((c) => fetchCryptoWeeklyData(c.id as string))
  )

  const cryptos = cryptoCoins.map((coin, idx) => {
    const currentPrice = coin.current_price as number
    const ath = coin.ath as number
    const drawdownPct = calcDrawdownPct(currentPrice, ath)
    const isYahooFallback = yahooFallbackIds.has(coin.id as string)

    const weeklyData = cryptoWeeklyResults[idx]
    const ema50 = weeklyData?.ema50 ?? null
    const ema200 = weeklyData?.ema200 ?? null
    const rsi = weeklyData?.rsi ?? null
    const sparkline = weeklyData?.sparkline ?? []

    const { multiplier, status } = calculateDCAMultiplier(currentPrice, drawdownPct, ema200, rsi)

    return {
      id: coin.id,
      symbol: (coin.symbol as string).toUpperCase(),
      name: coin.name,
      icon: COIN_ICONS[coin.id as string] ?? (coin.symbol as string).toUpperCase(),
      currentPrice,
      referenceHigh: ath,
      highLabel: isYahooFallback ? "52W High" : "ATH",
      athDate: isYahooFallback ? "Last 52w" : ((coin.ath_date as string) ?? "").split("T")[0],
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(ath),
      sparkline,
      ema50,
      ema200,
      rsi,
      dcaMultiplier: multiplier,
      dcaStatus: status,
      source: isYahooFallback ? "yahoo" : "coingecko",
      marketCap: (coin.market_cap as number) ?? 0,
    }
  })

  // 4. ETFs via Yahoo Finance (parallel)
  const yahooResults = await Promise.allSettled(ETF_TICKERS.map(fetchYahooAsset))

  const sectors = ETF_TICKERS.map((ticker, idx) => {
    const resItem = yahooResults[idx] as any
    const yahoo = resItem.status === "fulfilled" ? resItem.value : null
    const ref = SECTOR_ATH_REFERENCE[ticker]

    const currentPrice = yahoo?.currentPrice ?? ref?.currentPrice ?? 0
    const high = yahoo?.ath ?? ref?.ath ?? 0
    const drawdownPct = calcDrawdownPct(currentPrice, high)
    const sparkline = yahoo?.sparkline ?? []
    const ema50 = yahoo?.ema50 ?? null
    const ema200 = yahoo?.ema200 ?? null
    const rsi = yahoo?.rsi ?? null

    const { multiplier, status } = calculateDCAMultiplier(currentPrice, drawdownPct, ema200, rsi)

    return {
      ticker,
      name: SECTOR_SHORT_NAMES[ticker] ?? ticker,
      icon: SECTOR_ICONS[ticker] ?? "📊",
      currentPrice,
      referenceHigh: high,
      highLabel: "ATH",
      refAth: null,
      refAthDate: null,
      athDate: yahoo ? yahoo.athDate : (ref?.athDate ?? "N/A"),
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(high),
      sparkline,
      ema50,
      ema200,
      rsi,
      dcaMultiplier: multiplier,
      dcaStatus: status,
      source: yahoo ? "live" : "reference",
      marketCap: STATIC_MARKET_CAPS[ticker] ?? 0,
    }
  })

  // 5. Stats
  const allAssets = [...targetAssets, ...cryptos, ...sectors]
  const avgDrawdown =
    allAssets.length > 0
      ? allAssets.reduce((s, a) => s + a.drawdownPct, 0) / allAssets.length
      : 0

  // Visible failure state: the UI shows these instead of silently
  // keeping old numbers. "reference" assets are the static fallback
  // prices in lib/dashboard-data, not live data.
  const warnings: string[] = []
  if (cryptoCoins.length === 0) {
    warnings.push("CoinGecko and Yahoo Finance both unavailable - crypto prices missing (retried)")
  } else if (yahooFallbackIds.size > 0) {
    warnings.push("Crypto prices from Yahoo Finance fallback - CoinGecko unavailable (retried)")
  }
  const referenceCount = [...targetAssets, ...sectors].filter((a) => a.source === "reference").length
  if (referenceCount > 0) {
    warnings.push(`Yahoo Finance unavailable for ${referenceCount} asset(s) - showing static reference prices`)
  }

  return NextResponse.json({
    targetAssets,
    cryptos,
    sectors,
    stats: {
      total: allAssets.length,
      avgDrawdown: +avgDrawdown.toFixed(2),
      cryptoCount: cryptos.length,
      sectorCount: sectors.length,
      targetCount: targetAssets.length,
    },
    warnings,
    updatedAt: new Date().toISOString(),
  })
}

