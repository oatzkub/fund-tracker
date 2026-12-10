import { NextResponse } from "next/server"
import { fetchYahooCryptoHistory } from "@/lib/yahoo-crypto"
import type { CoinId } from "@/lib/coins"

export const revalidate = 60 // 1 minute

export async function GET(
  _req: Request,
  { params }: { params: { coin: string } }
) {
  const { coin } = params
  // All 5 tracked coins. History comes ONLY from Yahoo Finance
  // (CoinGecko was removed 10 Dec 2026): daily OHLC + closes, 90 days.
  const validCoins = ["bitcoin", "ethereum", "solana", "binancecoin", "hyperliquid"]

  if (!validCoins.includes(coin)) {
    return NextResponse.json({ error: "Invalid coin" }, { status: 400 })
  }

  try {
    const yahoo = await fetchYahooCryptoHistory(coin as CoinId)
    if (!yahoo) {
      return NextResponse.json({ error: "OHLC fetch failed on Yahoo Finance" }, { status: 503 })
    }
    return NextResponse.json({ ohlc: yahoo.ohlc, prices: yahoo.prices, source: "yahoo" })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
