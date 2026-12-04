import { NextResponse } from "next/server"
import { coinGeckoHeaders, fetchWithRetry } from "@/lib/fetch-retry"

export const revalidate = 60 // 1 minute

export async function GET(
  _req: Request,
  { params }: { params: { coin: string } }
) {
  const { coin } = params
  // All 8 tracked coins. Hyperliquid's CoinGecko id is "hyperliquid"
  // ("hyperliquid-spot" 404s), verified live Dec 2026: OHLC + market
  // chart both return data for hyperliquid, uniswap, aave and astar.
  const validCoins = ["bitcoin", "ethereum", "solana", "binancecoin", "hyperliquid", "uniswap", "aave", "astar"]

  if (!validCoins.includes(coin)) {
    return NextResponse.json({ error: "Invalid coin" }, { status: 400 })
  }

  try {
    // Fetch OHLC (90 days for local high detection)
    const ohlcUrl = `https://api.coingecko.com/api/v3/coins/${coin}/ohlc?vs_currency=usd&days=90`
    const ohlcRes = await fetchWithRetry(ohlcUrl, {
      headers: coinGeckoHeaders(),
      next: { revalidate: 60 },
    })

    if (!ohlcRes.ok) {
      return NextResponse.json({ error: "OHLC fetch failed" }, { status: 503 })
    }

    const ohlcRaw: [number, number, number, number, number][] = await ohlcRes.json()
    const ohlc = ohlcRaw.map(([time, open, high, low, close]) => ({
      time: Math.floor(time / 1000),
      open, high, low, close
    }))

    // Fetch 30d price history for chart
    const histUrl = `https://api.coingecko.com/api/v3/coins/${coin}/market_chart?vs_currency=usd&days=30&interval=daily`
    const histRes = await fetchWithRetry(histUrl, {
      headers: coinGeckoHeaders(),
      next: { revalidate: 60 },
    })
    const histData = histRes.ok ? await histRes.json() : { prices: [] }

    const prices = (histData.prices as [number, number][]).map(([ts, price]) => ({
      timestamp: Math.floor(ts / 1000),
      price
    }))

    return NextResponse.json({ ohlc, prices })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
