import { NextResponse } from "next/server"
import { fetchYahooCryptoPrices } from "@/lib/yahoo-crypto"

export const dynamic = "force-dynamic" // always fetch fresh prices; CDN cache is disabled in vercel.json

// Crypto prices come ONLY from Yahoo Finance (lib/yahoo-crypto.ts).
// CoinGecko was removed 10 Dec 2026 - rate-limited from Vercel's shared
// egress IP even with a demo key, so it was already falling back to
// Yahoo on every request. 5 tracked coins: BTC, ETH, SOL, BNB, HYPE.
// NOTE: Yahoo rows carry source "yahoo" and their `ath` is the 52-week
// high, NOT the all-time high - see lib/yahoo-crypto.ts.

export async function GET() {
  const result = await fetchYahooCryptoPrices()

  // 503 only when NO coin at all could be priced.
  if (result.length === 0) {
    return NextResponse.json(
      { error: "Yahoo Finance unavailable" },
      { status: 503 }
    )
  }

  return NextResponse.json(result)
}
