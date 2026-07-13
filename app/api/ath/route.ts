import { NextResponse } from "next/server"
import {
  SECTOR_ATH_REFERENCE, SECTOR_ICONS, SECTOR_SHORT_NAMES,
  calcDrawdownPct, getFibPrices, getFibZone, calculateEMA,
} from "@/lib/dashboard-data"

export const revalidate = 60

const COIN_ICONS: Record<string, string> = {
  bitcoin: "₿",
  ethereum: "♦",
  solana: "◎",
  binancecoin: "⬡",
}

const ETF_TICKERS = ["IXN", "IXG", "RXI", "IXP", "EXI", "IXC", "KXI", "PICK", "IXJ", "JXI", "REET", "GLDM"]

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

interface YahooChart {
  chart?: {
    result?: YahooResult[]
  }
}

async function safeFetch<T>(url: string, timeout = 8000): Promise<T | null> {
  try {
    const ctrl = new AbortController()
    const id = setTimeout(() => ctrl.abort(), timeout)
    const res = await fetch(url, { signal: ctrl.signal, next: { revalidate: 60 } })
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

/* ---------- Crypto (CoinGecko) ---------- */

const CG_HEADERS: Record<string, string> = {
  Accept: "application/json",
  ...(process.env.COINGECKO_API_KEY ? { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY } : {}),
}

async function fetchCryptoPrices() {
  const ids = "bitcoin,ethereum,solana,binancecoin"
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h,7d`,
      { headers: CG_HEADERS, next: { revalidate: 60 } }
    )
    if (!res.ok) return null
    return res.json() as Promise<Record<string, unknown>[]>
  } catch {
    return null
  }
}

async function fetchCryptoSparkline(id: string): Promise<SparklinePoint[]> {
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=365&interval=daily`,
      { headers: CG_HEADERS, next: { revalidate: 300 } }
    )
    if (!res.ok) return []
    const data: { prices: [number, number][] } = await res.json()
    return data.prices.map(([t, p]) => ({ t: Math.floor(t / 1000), p }))
  } catch {
    return []
  }
}

/* ---------- ETFs (Yahoo Finance) ---------- */

async function fetchYahooEtf(ticker: string) {
  const [dailyData, historyData] = await Promise.all([
    safeFetch<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=2y`),
    safeFetch<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1mo&range=max`)
  ])

  const dailyResult = dailyData?.chart?.result?.[0]
  const historyResult = historyData?.chart?.result?.[0]
  if (!dailyResult?.meta?.regularMarketPrice) return null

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

  // Ensure current 52W High from daily data is also counted if it exceeds monthly ATH
  const fiftyTwoWeekHigh = dailyResult.meta.fiftyTwoWeekHigh ?? dailyResult.meta.regularMarketPrice ?? 0
  const finalAth = Math.max(athVal, fiftyTwoWeekHigh)
  const finalAthDate = athDate !== "N/A" ? athDate : "Last 52w"

  const fullSparkline = extractSparkline(dailyResult)
  const prices = fullSparkline.map((pt) => pt.p)
  const ema50 = calculateEMA(prices, 50)
  const ema200 = calculateEMA(prices, 200)

  return {
    currentPrice: dailyResult.meta.regularMarketPrice,
    ath: finalAth,
    athDate: finalAthDate,
    sparkline: fullSparkline.slice(-252),
    ema50: ema50 ? +ema50.toFixed(2) : null,
    ema200: ema200 ? +ema200.toFixed(2) : null,
  }
}

/* ---------- Main ---------- */

export async function GET() {
  // 1. Crypto prices
  const cryptoRaw = await fetchCryptoPrices()
  const cryptoCoins: any[] = Array.isArray(cryptoRaw) ? cryptoRaw : []

  // 2. Crypto sparklines (parallel)
  const cryptoSparklines = await Promise.all(
    cryptoCoins.map((c) => fetchCryptoSparkline(c.id as string))
  )

  const cryptos = cryptoCoins.map((coin, idx) => {
    const currentPrice = coin.current_price as number
    const ath = coin.ath as number
    const drawdownPct = calcDrawdownPct(currentPrice, ath)
    const sparkline = cryptoSparklines[idx]
    const prices = sparkline.map((pt) => pt.p)
    const ema50 = calculateEMA(prices, 50)
    const ema200 = calculateEMA(prices, 200)

    return {
      id: coin.id,
      symbol: (coin.symbol as string).toUpperCase(),
      name: coin.name,
      icon: COIN_ICONS[coin.id as string] ?? (coin.symbol as string).toUpperCase(),
      currentPrice,
      referenceHigh: ath,
      highLabel: "ATH",
      athDate: ((coin.ath_date as string) ?? "").split("T")[0],
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(ath),
      sparkline,
      ema50: ema50 ? +ema50.toFixed(2) : null,
      ema200: ema200 ? +ema200.toFixed(2) : null,
      source: "coingecko",
    }
  })

  // 3. ETFs via Yahoo Finance (parallel)
  const yahooResults = await Promise.allSettled(ETF_TICKERS.map(fetchYahooEtf))

  const sectors = ETF_TICKERS.map((ticker, idx) => {
    const resItem = yahooResults[idx] as any
    const yahoo = resItem.status === "fulfilled" ? resItem.value : null
    const ref = SECTOR_ATH_REFERENCE[ticker]

    const currentPrice = yahoo?.currentPrice ?? ref?.currentPrice ?? 0
    const high = yahoo?.ath ?? ref?.ath ?? 0
    const drawdownPct = calcDrawdownPct(currentPrice, high)
    const sparkline = yahoo?.sparkline ?? []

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
      ema50: yahoo?.ema50 ?? null,
      ema200: yahoo?.ema200 ?? null,
      source: yahoo ? "live" : "reference",
    }
  })

  // 4. Stats
  const allAssets = [...cryptos, ...sectors]
  const avgDrawdown =
    allAssets.length > 0
      ? allAssets.reduce((s, a) => s + a.drawdownPct, 0) / allAssets.length
      : 0

  return NextResponse.json({
    cryptos,
    sectors,
    stats: {
      total: allAssets.length,
      avgDrawdown: +avgDrawdown.toFixed(2),
      cryptoCount: cryptos.length,
      sectorCount: sectors.length,
    },
    updatedAt: new Date().toISOString(),
  })
}
