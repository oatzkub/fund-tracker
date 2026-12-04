"use client"

import { useEffect, useMemo, useState } from "react"
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import MarketStatus from "@/components/market-status"
import { fmtPct } from "@/lib/utils"

interface MonthlyReturn {
  yearMonth: string
  returnPct: number
}

interface SectorData {
  categoryId: string
  categoryNameTH: string
  categoryNameEN: string
  color: string
  icon: string
  monthlyReturns: MonthlyReturn[]
  avgReturn: number
  winRate: number
  maxConsecMonths: number
  currentStreak: number
  lastMonthReturn: number
  rank: number
  source: "yahoo" | "mock"
  fundSymbol?: string
  etfTicker: string
  etfName: string
  proxy?: boolean
  proxyNote?: string
}

interface FundsResponse {
  sectors: SectorData[]
  correlations: { follower: string; correlation: number; avgDelay: number }[]
  months: number
  warnings?: string[]
  updatedAt: string
}

const MONTH_OPTIONS = [3, 6, 12, 24] as const

// Cumulative index from monthly returns: first month = 100, each month
// multiplies by (1 + return%). Built only from the monthlyReturns the
// API already returns - no extra history endpoint needed. Note the latest
// month is month-to-date, not a completed month.
function buildIndexData(sectors: SectorData[]) {
  const months = sectors[0]?.monthlyReturns.map((r) => r.yearMonth) ?? []
  return months.map((ym, idx) => {
    const row: Record<string, string | number> = { yearMonth: ym }
    for (const s of sectors) {
      let value = 100
      for (let i = 0; i <= idx; i++) {
        value *= 1 + (s.monthlyReturns[i]?.returnPct ?? 0) / 100
      }
      row[s.etfTicker || s.categoryId] = +value.toFixed(2)
    }
    return row
  })
}

export default function FundsPage() {
  const [months, setMonths] = useState<number>(24)
  const [data, setData] = useState<FundsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    fetch(`/api/funds?months=${months}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(`Request failed (${r.status})`)))
      .then((d: FundsResponse) => {
        if (!alive) return
        setData(d)
        setSelected((cur) => cur ?? d.sectors[0]?.categoryId ?? null)
      })
      .catch((e) => { if (alive) setError(String(e)) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [months])

  const indexData = useMemo(() => (data ? buildIndexData(data.sectors) : []), [data])
  const selectedSector = useMemo(
    () => data?.sectors.find((s) => s.categoryId === selected) ?? data?.sectors[0] ?? null,
    [data, selected]
  )
  const mockCount = data?.sectors.filter((s) => s.source === "mock").length ?? 0

  return (
    <div className="max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-text-primary">Funds — Sector Returns</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Monthly returns by Morningstar-style sector, driven by a liquid Yahoo Finance ETF per sector
          (Thai fund NAV was dropped — the SEC Open API is subscription-key gated).
          The latest month is month-to-date, not a completed month.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MarketStatus />
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1 font-mono text-xs text-text-muted">
            Updated: {data?.updatedAt ? new Date(data.updatedAt).toLocaleString("en-US") : "…"}
          </span>
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1 font-mono text-xs text-text-muted">
            Source: {data ? `${data.sectors.filter((s) => s.source === "yahoo").length} Yahoo · ${mockCount} mock` : "…"}
          </span>
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1 font-mono text-xs text-text-muted">
            Refreshes hourly
          </span>
        </div>
        {data?.warnings?.map((w) => (
          <div key={w} className="mt-3 rounded-2xl border border-accent-amber/30 bg-accent-amber/10 p-4 text-sm text-accent-amber">
            ⚠️ {w}
          </div>
        ))}
        {error ? (
          <div className="mt-3 rounded-2xl border border-accent-red/30 bg-accent-red/10 p-4 text-sm text-accent-red">
            Failed to load funds data: {error} — showing nothing instead of stale numbers.
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs uppercase tracking-widest text-text-muted">Range:</span>
        {MONTH_OPTIONS.map((m) => (
          <button
            key={m}
            onClick={() => setMonths(m)}
            className={`rounded-md px-3 py-1 font-mono text-xs transition-all ${
              months === m
                ? "border border-bg-border bg-bg-card font-bold text-text-primary shadow-sm"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            {m}M
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center text-text-muted">Loading funds data…</div>
      ) : data ? (
        <>
          {/* ─── Cumulative index chart (first month = 100) ─── */}
          <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">
              Cumulative index (first month = 100) · click a row below to highlight a sector
            </div>
            <div className="mt-3 h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={indexData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                  <XAxis dataKey="yearMonth" tick={{ fill: "#8888aa", fontSize: 10 }} />
                  <YAxis tick={{ fill: "#8888aa", fontSize: 10 }} domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                    formatter={(value: number, name: string) => [`${value.toFixed(1)}`, name]}
                  />
                  <Legend />
                  {data.sectors.map((s) => {
                    const key = s.etfTicker || s.categoryId
                    const active = !selectedSector || s.categoryId === selectedSector.categoryId
                    return (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        stroke={s.color}
                        strokeWidth={active ? 2.5 : 1.5}
                        strokeOpacity={active ? 1 : 0.45}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-text-muted">
              Built from the monthly returns above. REIT-TH (REET) is a global-REIT proxy — no liquid Thai-REIT ETF exists on Yahoo.
            </p>
          </div>

          {/* ─── Sector table ─── */}
          <div className="overflow-x-auto rounded-2xl border border-bg-border bg-bg-card">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-bg-border font-mono text-xs uppercase tracking-wider text-text-muted">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Sector</th>
                  <th className="px-4 py-3">ETF</th>
                  <th className="px-4 py-3 text-right">Last month</th>
                  <th className="px-4 py-3 text-right">Avg / mo</th>
                  <th className="px-4 py-3 text-right">Win rate</th>
                  <th className="px-4 py-3 text-right">Streak</th>
                  <th className="px-4 py-3">Source</th>
                </tr>
              </thead>
              <tbody>
                {data.sectors.map((s) => (
                  <tr
                    key={s.categoryId}
                    onClick={() => setSelected(s.categoryId)}
                    className={`cursor-pointer border-b border-bg-border last:border-0 transition-colors hover:bg-bg-hover ${
                      s.categoryId === selectedSector?.categoryId ? "bg-accent-blue/5" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-text-muted">{s.rank}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-text-primary">{s.categoryNameEN}</div>
                      <div className="text-xs text-text-muted">{s.categoryNameTH}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-text-primary">{s.etfTicker}</span>
                      {s.proxy ? (
                        <span className="ml-2 rounded bg-accent-amber/20 px-1.5 py-0.5 font-mono text-[10px] text-accent-amber" title={s.proxyNote}>
                          PROXY
                        </span>
                      ) : null}
                      <div className="text-xs text-text-muted">{s.etfName}</div>
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-bold ${s.lastMonthReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                      {fmtPct(s.lastMonthReturn)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-text-primary">{fmtPct(s.avgReturn)}</td>
                    <td className="px-4 py-3 text-right font-mono text-text-primary">{s.winRate.toFixed(1)}%</td>
                    <td className="px-4 py-3 text-right font-mono text-text-primary">
                      {s.currentStreak} mo <span className="text-text-muted">(max {s.maxConsecMonths})</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 font-mono text-[10px] ${s.source === "yahoo" ? "bg-accent-green/10 text-accent-green" : "bg-accent-amber/20 text-accent-amber"}`}>
                        {s.source === "yahoo" ? "YAHOO LIVE" : "MOCK — Yahoo failed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.correlations.length > 0 ? (
            <div className="rounded-2xl border border-bg-border bg-bg-card p-5 text-sm text-text-secondary">
              <span className="font-semibold text-text-primary">Leader / followers: </span>
              {data.correlations.map((c) => `${c.follower} (${c.correlation.toFixed(1)}%, ~${c.avgDelay} mo delay)`).join(" · ")}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
