import { NextResponse } from "next/server"

export const dynamic = "force-dynamic" // always fetch fresh CoinGecko prices; CDN cache is disabled in vercel.json

export async function GET() {
  try {
    const ids = "bitcoin,ethereum,solana,binancecoin"
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h,7d`
    
    const res = await fetch(url, {
      headers: {
        "Accept": "application/json",
        ...(process.env.COINGECKO_API_KEY
          ? { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY }
          : {})
      },
      cache: "no-store" 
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
