import { NextResponse } from "next/server"
import {
  SECTOR_ATH_REFERENCE, SECTOR_ICONS, SECTOR_SHORT_NAMES,
  calcDrawdownPct, getFibPrices, getFibZone,
} from "@/lib/dashboard-data"

export const revalidate = 60

const COIN_ICONS: Record<string, string> = {
  bitcoin: "₿",
  ethereum: "♦",
  solana: "◎",
  binancecoin: "⬡",
}

const ETF_TICKERS = ["VGT", "IXG", "RXI", "IXP", "EXI", "IXC", "KXI", "PICK", "IXJ", "JXI", "REET", "GLD"]

interface SparklinePoint {
  t: number
  p: number
}

async function safeFetch<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 60 } })
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

/* ---------- Crypto ---------- */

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
      `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=30&interval=daily`,
      { headers: CG_HEADERS, next: { revalidate: 300 } }
    )
    if (!res.ok) return []
    const data: { prices: [number, number][] } = await res.json()
    return data.prices.map(([t, p]) => ({ t: Math.floor(t / 1000), p }))
  } catch {
    return []
  }
}

/* ---------- ETFs ---------- */

async function fetchEtfPrice(ticker: string): Promise<number | null> {
  const data = await safeFetch<{ Price: number }>(`https://stockprices.dev/api/etfs/${ticker}`)
  return data?.Price ?? null
}

async function fetchEtfSparkline(ticker: string): Promise<SparklinePoint[]> {
  const data = await safeFetch<{
    chart?: { result?: { timestamp: number[]; indicators: { quote: { close: number[] }[] } }[] }
  }>(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1mo`)
  const result = data?.chart?.result?.[0]
  if (!result) return []
  const timestamps = result.timestamp
  const closes = result.indicators?.quote?.[0]?.close
  if (!timestamps || !closes) return []
  return timestamps.map((t, i) => ({ t, p: closes[i] })).filter((pt) => pt.p != null)
}

/* ---------- Main ---------- */

export async function GET() {
  // 1. Crypto prices
  const cryptoRaw = await fetchCryptoPrices()
  const cryptoCoins: Record<string, unknown>[] = Array.isArray(cryptoRaw) ? cryptoRaw : []

  // 2. Crypto sparklines (parallel)
  const cryptoSparklines = await Promise.all(
    cryptoCoins.map((c) => fetchCryptoSparkline(c.id as string))
  )

  const cryptos = cryptoCoins.map((coin, idx) => {
    const currentPrice = coin.current_price as number
    const ath = coin.ath as number
    const drawdownPct = calcDrawdownPct(currentPrice, ath)
    return {
      id: coin.id,
      symbol: (coin.symbol as string).toUpperCase(),
      name: coin.name,
      icon: COIN_ICONS[coin.id as string] ?? (coin.symbol as string).toUpperCase(),
      currentPrice,
      ath,
      athDate: ((coin.ath_date as string) ?? "").split("T")[0],
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(ath),
      sparkline: cryptoSparklines[idx],
      source: "coingecko",
    }
  })

  // 3. ETF prices (parallel)
  const etfPriceResults = await Promise.allSettled(ETF_TICKERS.map(fetchEtfPrice))

  // 4. ETF sparklines (parallel)
  const etfSparkResults = await Promise.allSettled(ETF_TICKERS.map(fetchEtfSparkline))

  const sectors = ETF_TICKERS.map((ticker, idx) => {
    const livePrice = etfPriceResults[idx].status === "fulfilled" ? etfPriceResults[idx].value : null
    const ref = SECTOR_ATH_REFERENCE[ticker]
    const currentPrice = livePrice ?? ref?.currentPrice ?? 0
    const ath = ref?.ath ?? 0
    const drawdownPct = calcDrawdownPct(currentPrice, ath)

    const sparkline =
      etfSparkResults[idx].status === "fulfilled" && etfSparkResults[idx].value.length > 0
        ? etfSparkResults[idx].value
        : []

    return {
      ticker,
      name: SECTOR_SHORT_NAMES[ticker] ?? ticker,
      icon: SECTOR_ICONS[ticker] ?? "📊",
      currentPrice,
      ath,
      athDate: ref?.athDate ?? "N/A",
      drawdownPct: +drawdownPct.toFixed(2),
      fibZone: getFibZone(drawdownPct),
      fibPrices: getFibPrices(ath),
      sparkline,
      source: livePrice ? ("live" as const) : ("reference" as const),
    }
  })

  // 5. Stats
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
