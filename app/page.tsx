import Link from "next/link"
import { fmtPct } from "@/lib/utils"

async function getDashboardData() {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    const [fundsRes, cryptoRes] = await Promise.allSettled([
      fetch(`${baseUrl}/api/funds?months=3`, { next: { revalidate: 3600 } }),
      fetch(`${baseUrl}/api/crypto/prices`, { next: { revalidate: 60 } }),
    ])

    const funds = fundsRes.status === "fulfilled" && fundsRes.value.ok
      ? await fundsRes.value.json() : null
    const crypto = cryptoRes.status === "fulfilled" && cryptoRes.value.ok
      ? await cryptoRes.value.json() : []

    return { funds, crypto }
  } catch {
    return { funds: null, crypto: [] }
  }
}

const COIN_COLORS: Record<string, string> = {
  bitcoin: "#f7931a", ethereum: "#627eea",
  solana: "#9945ff", binancecoin: "#f0b90b"
}

export default async function DashboardPage() {
  const { funds, crypto } = await getDashboardData()
  const topSector = funds?.sectors?.[0]
  const secondSector = funds?.sectors?.[1]

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="font-display text-3xl font-bold text-text-primary">
          Dashboard
        </h1>
        <p className="text-text-secondary text-sm mt-1">
          Sector rotation overview + crypto trailing stop alerts
        </p>
      </div>

      {/* Top Alert Banner */}
      {topSector && (
        <div className="rounded-xl border border-accent-green/30 bg-accent-green/5 p-4 flex items-center gap-4">
          <div className="flex-shrink-0 w-2 h-2 rounded-full bg-accent-green relative">
            <div className="absolute inset-0 rounded-full bg-accent-green ping-slow" />
          </div>
          <div>
            <div className="text-sm font-semibold text-accent-green">
              {topSector.icon} Sector นำโด่ง: {topSector.categoryNameTH} ({topSector.categoryNameEN})
            </div>
            <div className="text-xs text-text-secondary mt-0.5">
              เดือนล่าสุด: {fmtPct(topSector.lastMonthReturn)} •
              Streak: {topSector.currentStreak} เดือนติด •
              Win rate: {topSector.winRate}%
            </div>
          </div>
          <Link href="/sectors" className="ml-auto text-xs text-accent-green hover:underline">
            ดูทั้งหมด →
          </Link>
        </div>
      )}

      {/* Grid: Sector + Crypto */}
      <div className="grid grid-cols-2 gap-4">
        {/* Top 2 Sectors */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-text-muted uppercase tracking-widest font-mono">
            Top Sectors (เดือนนี้)
          </h2>
          {[topSector, secondSector].filter(Boolean).map((s, i) => s && (
            <Link key={s.categoryId} href="/sectors"
              className="block bg-bg-card border border-bg-border rounded-xl p-4 hover:border-accent-green/40 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">{s.icon}</div>
                  <div>
                    <div className="font-semibold text-text-primary text-sm">
                      #{i + 1} {s.categoryNameTH}
                    </div>
                    <div className="text-xs text-text-secondary">{s.categoryNameEN}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-lg font-mono font-bold ${s.lastMonthReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                    {fmtPct(s.lastMonthReturn)}
                  </div>
                  <div className="text-xs text-text-secondary">{s.currentStreak}m streak</div>
                </div>
              </div>
            </Link>
          ))}

          {/* Follower Sectors */}
          {funds?.correlations?.length > 0 && (
            <div className="bg-bg-card border border-bg-border rounded-xl p-4">
              <div className="text-xs text-text-muted mb-3 font-mono uppercase tracking-wider">
                Sectors ที่มักตามมา
              </div>
              {funds.correlations.map((c: { follower: string; correlation: number }) => (
                <div key={c.follower} className="flex justify-between items-center py-1.5">
                  <span className="text-sm text-text-secondary">{c.follower}</span>
                  <span className="text-xs font-mono text-accent-amber">
                    {c.correlation}% likely
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Crypto Trailing Stop Summary */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-text-muted uppercase tracking-widest font-mono">
            Crypto Trailing Stop
          </h2>
          {crypto.length > 0 ? crypto.map((coin: {
            id: string; symbol: string; name: string;
            current_price: number; price_change_percentage_24h: number
          }) => (
            <Link key={coin.id} href="/crypto"
              className="block bg-bg-card border border-bg-border rounded-xl p-4 hover:border-accent-blue/40 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ background: COIN_COLORS[coin.id] ?? "#888" }} />
                  <span className="font-mono font-semibold text-sm">{coin.symbol.toUpperCase()}</span>
                  <span className="text-xs text-text-secondary">{coin.name}</span>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm text-text-primary">
                    ${coin.current_price.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  </div>
                  <div className={`text-xs font-mono ${coin.price_change_percentage_24h >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                    {fmtPct(coin.price_change_percentage_24h)} 24h
                  </div>
                </div>
              </div>
            </Link>
          )) : (
            <div className="bg-bg-card border border-bg-border rounded-xl p-4 text-center text-text-muted text-sm">
              Loading crypto data...
            </div>
          )}
          <Link href="/crypto"
            className="block text-center text-xs text-accent-blue hover:underline py-2">
            ดู Trailing Stop →
          </Link>
        </div>
      </div>

      {/* Quick Nav Cards */}
      <div className="grid grid-cols-3 gap-4 pt-4">
        {[
          { href: "/sectors",  label: "Sector Rotation",  desc: "วัดทุกเดือน ว่า sector ไหนนำ", icon: "◍", color: "accent-green" },
          { href: "/backtest", label: "DCA Backtest",      desc: "จำลองกำไรถ้า DCA ตาม sector",  icon: "◎", color: "accent-amber" },
          { href: "/crypto",   label: "Trailing Stop",     desc: "BTC ETH SOL BNB 5/10/15%",    icon: "◉", color: "accent-blue" },
        ].map(card => (
          <Link key={card.href} href={card.href}
            className="bg-bg-card border border-bg-border rounded-xl p-5 hover:bg-bg-hover transition-all group">
            <div className={`text-2xl mb-3 group-hover:text-${card.color} transition-colors`}>
              {card.icon}
            </div>
            <div className="font-semibold text-text-primary text-sm">{card.label}</div>
            <div className="text-xs text-text-secondary mt-1">{card.desc}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
