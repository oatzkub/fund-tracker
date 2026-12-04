import { NextResponse } from "next/server"
import { coinGeckoHeaders, fetchWithRetry } from "@/lib/fetch-retry"
import { fetchYahooCryptoHistory } from "@/lib/yahoo-crypto"
import type { CoinId } from "@/lib/coingecko"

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
    // 1. Primary: CoinGecko OHLC (90 days for local high detection)
    const ohlcUrl = `https://api.coingecko.com/api/v3/coins/${coin}/ohlc?vs_currency=usd&days=90`
    const ohlcRes = await fetchWithRetry(ohlcUrl, {
      headers: coinGeckoHeaders(),
      next: { revalidate: 60 },
    })

    if (!ohlcRes.ok) {
      // 2. Fallback: Yahoo Finance daily OHLC + closes (90d, 1d bars).
      // Yahoo is only used when CoinGecko history fails.
      const yahoo = await fetchYahooCryptoHistory(coin as CoinId)
      if (!yahoo) {
        return NextResponse.json({ error: "OHLC fetch failed on CoinGecko and Yahoo Finance" }, { status: 503 })
      }
      return NextResponse.json({ ohlc: yahoo.ohlc, prices: yahoo.prices, source: "yahoo" })
    }

    const ohlcRaw: [number, number, number, number, number][] = await ohlcRes.json()
    const ohlc = ohlcRaw.map(([time, open, high, low, close]) => ({
      time: Math.floor(time / 1000),
      open, high, low, close
    }))

    // Fetch 30d price history for chart (CoinGecko first)
    const histUrl = `https://api.coingecko.com/api/v3/coins/${coin}/market_chart?vs_currency=usd&days=30&interval=daily`
    const histRes = await fetchWithRetry(histUrl, {
      headers: coinGeckoHeaders(),
      next: { revalidate: 60 },
    })

    if (histRes.ok) {
      const histData = await histRes.json()
      const prices = (histData.prices as [number, number][]).map(([ts, price]) => ({
        timestamp: Math.floor(ts / 1000),
        price
      }))
      return NextResponse.json({ ohlc, prices, source: "coingecko" })
    }

    // CoinGecko OHLC worked but its market_chart did not - use Yahoo
    // daily closes for the chart instead of an empty chart.
    const yahoo = await fetchYahooCryptoHistory(coin as CoinId)
    return NextResponse.json({
      ohlc,
      prices: yahoo?.prices ?? [],
      source: "mixed",
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
