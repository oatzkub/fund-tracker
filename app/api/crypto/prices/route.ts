import { NextResponse } from "next/server"
import { coinGeckoHeaders, fetchWithRetry } from "@/lib/fetch-retry"
import { fetchYahooCryptoPrices } from "@/lib/yahoo-crypto"

export const dynamic = "force-dynamic" // always fetch fresh prices; CDN cache is disabled in vercel.json

// All 8 tracked coins (same ids as /api/ath). Hyperliquid's CoinGecko id
// is "hyperliquid" - "hyperliquid-spot" returns no data.
const COIN_IDS = "bitcoin,ethereum,solana,binancecoin,hyperliquid,uniswap,aave,astar"
const COIN_ID_LIST = COIN_IDS.split(",")

export async function GET() {
  // 1. Primary: CoinGecko (up to 3 attempts on 5xx/429/network errors).
  // A free CoinGecko demo key (COINGECKO_API_KEY env var, set in Vercel)
  // raises the rate limit; without it - and even with it - the shared
  // Vercel IP can hit 429s.
  let cgData: Record<string, unknown>[] = []
  try {
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${COIN_IDS}&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h,7d`
    const res = await fetchWithRetry(url, {
      headers: coinGeckoHeaders(),
      cache: "no-store",
    })
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data)) {
        cgData = data.map((c) => ({ ...c, source: "coingecko" }))
      }
    }
  } catch {
    // Fall through to the Yahoo fallback below.
  }

  // 2. Fallback: Yahoo Finance, only for coins CoinGecko did not price
  // (all of them when CoinGecko is down, or just the missing ones when
  // it returns a partial list). One Yahoo request per missing ticker,
  // in parallel. Coins Yahoo cannot price are omitted, never invented.
  const result: any[] = [...cgData]
  const haveIds = new Set(cgData.map((c) => c.id as string))
  if (haveIds.size < COIN_ID_LIST.length) {
    const yahoo = await fetchYahooCryptoPrices()
    for (const coin of yahoo) {
      if (!haveIds.has(coin.id)) result.push(coin)
    }
  }

  // 503 only when NO coin at all could be priced from either source.
  if (result.length === 0) {
    return NextResponse.json(
      { error: "CoinGecko and Yahoo Finance both unavailable" },
      { status: 503 }
    )
  }

  return NextResponse.json(result)
}
