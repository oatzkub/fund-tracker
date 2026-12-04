import { NextResponse } from "next/server"
import { coinGeckoHeaders, fetchWithRetry } from "@/lib/fetch-retry"

export const dynamic = "force-dynamic" // always fetch fresh CoinGecko prices; CDN cache is disabled in vercel.json

// All 8 tracked coins (same ids as /api/ath). Hyperliquid's CoinGecko id
// is "hyperliquid" - "hyperliquid-spot" returns no data.
const COIN_IDS = "bitcoin,ethereum,solana,binancecoin,hyperliquid,uniswap,aave,astar"

export async function GET() {
  try {
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${COIN_IDS}&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h,7d`

    // Up to 3 attempts on 5xx/429/network errors. A free CoinGecko demo
    // key (COINGECKO_API_KEY env var, set in Vercel) raises the rate
    // limit; without it the shared Vercel IP can hit 429s.
    const res = await fetchWithRetry(url, {
      headers: coinGeckoHeaders(),
      cache: "no-store",
    })

    if (!res.ok) {
      return NextResponse.json({ error: "CoinGecko unavailable" }, { status: 503 })
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
