import { NextResponse } from "next/server"
import {
  SECTOR_ATH_REFERENCE, SECTOR_ICONS, SECTOR_SHORT_NAMES,
  TARGET_ICONS, TARGET_DESCRIPTIONS, TARGET_ATH_REFERENCE, STATIC_MARKET_CAPS,
  calcDrawdownPct, getFibPrices, getFibZone, calculateEMA, calculateRSI,
  computeLongTermLevels,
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
  indicators?: { quote: { close?: (number | null)[]; volume?: (number | null)[] }[] }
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

/* ---------- Crypto (Yahoo Finance only - CoinGecko removed 10 Dec 2026) ---------- */

// Current prices for the 5 tracked coins, from Yahoo Finance.
// Yahoo publishes NO market cap and NO all-time high, so each row's
// `ath` is the 52-WEEK high (flagged ath_is_52w_high) and market_cap
// is 0 (unknown, not zero value). Consumers must show highLabel
// "52W High", never "ATH", for crypto.
async function fetchCryptoPrices() {
  return fetchYahooCryptoPrices()
}

async function fetchCryptoWeeklyData(coinId: string) {
  try {
    // Use the verified Yahoo ticker mapping (lib/yahoo-crypto.ts):
    // plain "HYPE-USD" returns Not Found on Yahoo, so the
    // old `${symbol}-USD` construction silently dropped HYPE weekly
    // data (null EMA/RSI/sparkline) for that coin.
    const ticker = YAHOO_CRYPTO_TICKERS[coinId as keyof typeof YAHOO_CRYPTO_TICKERS] ?? `${coinId}-USD`
    const data = await safeFetch<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1wk&range=5y`)
    const result = data?.chart?.result?.[0]
    if (!result) return null

    // Aligned weekly series (timestamp, close, volume) - filtered jointly
    // so closes and volumes never shift out of alignment.
    const rawCloses: (number | null)[] = result.indicators?.quote?.[0]?.close ?? []
    const rawVolumes: (number | null)[] = result.indicators?.quote?.[0]?.volume ?? []
    const rawTs: number[] = result.timestamp ?? []
    const series = rawTs
      .map((t, i) => ({ t, p: rawCloses[i] ?? 0, v: rawVolumes[i] ?? 0 }))
      .filter((s) => s.p > 0)
    const fullSparkline = series.map(({ t, p }) => ({ t, p }))
    const prices = series.map((s) => s.p)
    const ema50 = calculateEMA(prices, 50)
    const ema200 = calculateEMA(prices, 200)
    const rsi = calculateRSI(prices, 14)
    // Long-term supports from the same 5y weekly series: 5y swing low
    // and volume-profile POC (see lib/dashboard-data).
    const { swingLow, poc } = computeLongTermLevels(
      prices,
      series.map((s) => s.t),
      series.map((s) => s.v)
    )

    return {
      sparkline: fullSparkline.slice(-52), // Last 52 weeks
      ema50: ema50 ? +ema50.toFixed(2) : null,
      ema200: ema200 ? +ema200.toFixed(2) : null,
      rsi: rsi ? +rsi.toFixed(1) : null,
      swingLow,
      poc,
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
  // Long-term supports from the same 5y weekly series: 5y swing low and
  // volume-profile POC (see lib/dashboard-data). Volumes are aligned to
  // the filtered sparkline by timestamp, not by index.
  const weeklyVolumes = weeklyResult.indicators?.quote?.[0]?.volume ?? []
  const weeklyTs: number[] = weeklyResult.timestamp ?? []
  const volByTime = new Map<number, number>()
  weeklyTs.forEach((t, i) => volByTime.set(t, weeklyVolumes[i] ?? 0))
  const { swingLow, poc } = computeLongTermLevels(
    prices,
    fullSparkline.map((pt) => pt.t),
    fullSparkline.map((pt) => volByTime.get(pt.t) ?? 0)
  )

  return {
    currentPrice: weeklyResult.meta.regularMarketPrice,
    ath: finalAth,
    athDate: finalAthDate,
    sparkline: fullSparkline.slice(-52), // Return last 52 weeks (1 year of weekly sparkline)
    ema50: ema50 ? +ema50.toFixed(2) : null,
    ema200: ema200 ? +ema200.toFixed(2) : null,
    rsi: rsi ? +rsi.toFixed(1) : null,
    swingLow,
    poc,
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
      swingLow: yahoo?.swingLow ?? null,
      poc: yahoo?.poc ?? null,
      dcaMultiplier: multiplier,
      dcaStatus: status,
      source: yahoo ? "live" : "reference",
      marketCap: STATIC_MARKET_CAPS[ticker] ?? 0,
    }
  })

  // 2. Live Crypto prices from Yahoo Finance (only source)
  const cryptoCoins: any[] = await fetchCryptoPrices()

  // 3. Crypto weekly historical charts (parallel)
  const cryptoWeeklyResults = await Promise.all(
    cryptoCoins.map((c) => fetchCryptoWeeklyData(c.id as string))
  )

  const cryptos = cryptoCoins.map((coin, idx) => {
    const currentPrice = coin.current_price as number
    const ath = coin.ath as number
    const drawdownPct = calcDrawdownPct(currentPrice, ath)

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
      highLabel: "52W High",
      athDate: "Last 52w",
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(ath),
      sparkline,
      ema50,
      ema200,
      rsi,
      swingLow: weeklyData?.swingLow ?? null,
      poc: weeklyData?.poc ?? null,
      dcaMultiplier: multiplier,
      dcaStatus: status,
      source: "yahoo",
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
      swingLow: yahoo?.swingLow ?? null,
      poc: yahoo?.poc ?? null,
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
    warnings.push("Yahoo Finance unavailable - crypto prices missing (retried)")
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

