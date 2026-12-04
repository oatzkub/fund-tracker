"use client"

import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import { SECTOR_ICONS, SECTOR_SHORT_NAMES, getDrawdownStyle, ETF_AUM_WEIGHTS } from "@/lib/dashboard-data"
import MarketStatus from "@/components/market-status"

interface SparklinePoint { t: number; p: number }

interface SectorData {
  ticker: string
  name: string
  icon: string
  currentPrice: number
  referenceHigh: number
  drawdownPct: number
  sparkline: SparklinePoint[]
  source: string
}

interface ATHResponse {
  sectors: SectorData[]
  warnings?: string[]
  updatedAt: string
}

const STAGES = [
  {
    name: "Recovery (Early)",
    icon: "🌱",
    color: "accent-green",
    border: "border-accent-green",
    bg: "bg-accent-green/5",
    text: "text-accent-green",
    tickers: ["IXN", "RXI", "IXP"],
    desc: "Tech, Consumer Cyclical & Communication lead the rebound",
  },
  {
    name: "Expansion (Mid)",
    icon: "📈",
    color: "accent-blue",
    border: "border-accent-blue",
    bg: "bg-accent-blue/5",
    text: "text-accent-blue",
    tickers: ["IXG", "EXI", "IXC", "PICK"],
    desc: "Financials, Industrials, Energy & Materials gain momentum",
  },
  {
    name: "Peak (Late)",
    icon: "⛰️",
    color: "accent-amber",
    border: "border-accent-amber",
    bg: "bg-accent-amber/5",
    text: "text-accent-amber",
    tickers: ["KXI", "IXJ", "JXI"],
    desc: "Defensive sectors outperform as growth decelerates",
  },
  {
    name: "Recession",
    icon: "📉",
    color: "accent-red",
    border: "border-accent-red",
    bg: "bg-accent-red/5",
    text: "text-accent-red",
    tickers: ["REET", "GLDM"],
    desc: "Real Estate & Gold act as safe havens",
  },
]

function MiniSparkline({ data, color, id }: { data: SparklinePoint[]; color: string; id: string }) {
  if (!data || data.length < 2) return null
  const gId = `rot-sg-${id}`
  return (
    <div className="h-8 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="p" stroke={color} strokeWidth={1.5} fill={`url(#${gId})`} isAnimationActive={false} dot={false} activeDot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function getTrend(sparkline: SparklinePoint[]): "up" | "down" | "flat" {
  if (!sparkline || sparkline.length < 2) return "flat"
  const first = sparkline[0].p
  const last = sparkline[sparkline.length - 1].p
  const change = ((last - first) / first) * 100
  if (change > 3) return "up"
  if (change < -3) return "down"
  return "flat"
}

function getSparklineColor(sparkline: SparklinePoint[]): string {
  if (!sparkline || sparkline.length < 2) return "#8888aa"
  const first = sparkline[0].p
  const last = sparkline[sparkline.length - 1].p
  return last >= first ? "#00e5a0" : "#ff4d6d"
}

const TREND_ICON = { up: "↑", down: "↓", flat: "→" }
const TREND_COLOR = { up: "text-accent-green", down: "text-accent-red", flat: "text-text-muted" }

export default function RotationPage() {
  const [data, setData] = useState<ATHResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    const load = () => {
      fetch("/api/ath", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (alive) setData(d) })
        .catch(() => {})
        .finally(() => { if (alive) setLoading(false) })
    }
    load()
    const interval = setInterval(load, 120000)
    return () => { alive = false; clearInterval(interval) }
  }, [])

  const { stageAvg, leadingStageIdx } = useMemo(() => {
    if (!data) return { stageAvg: [], leadingStageIdx: 0 }
    
    const avgs = STAGES.map((stage) => {
      const stageSectors = data.sectors.filter((s) => stage.tickers.includes(s.ticker))
      if (stageSectors.length === 0) return 100

      let weightedSum = 0
      let totalWeight = 0

      for (const s of stageSectors) {
        const weight = ETF_AUM_WEIGHTS[s.ticker] ?? 1.0
        weightedSum += s.drawdownPct * weight
        totalWeight += weight
      }

      return totalWeight > 0 ? weightedSum / totalWeight : 100
    })

    const minAvg = Math.min(...avgs)
    return { stageAvg: avgs, leadingStageIdx: avgs.indexOf(minAvg) }
  }, [data])

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="font-display text-2xl font-bold text-text-muted animate-pulse">Loading rotation data...</div>
      </div>
    )
  }

  if (!data?.sectors.length) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-2xl border border-accent-red/30 bg-accent-red/10 px-6 py-4 text-center text-sm text-text-muted">Unable to load data</div>
      </div>
    )
  }

  const sectorMap = new Map(data.sectors.map((s) => [s.ticker, s]))

  return (
    <div className="space-y-6">

      {/* ─── Header ─── */}
      <section className="relative overflow-hidden rounded-3xl border border-bg-border bg-gradient-to-br from-bg-card via-bg-card to-bg-base p-6 md:p-8">
        <div className="absolute inset-0 bg-grid-pattern opacity-30" />
        <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-accent-blue/8 blur-3xl" />
        <div className="absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-accent-amber/8 blur-3xl" />
        <div className="relative space-y-4">
          <div className="inline-flex rounded-full border border-bg-border bg-bg-base/70 px-3 py-1 font-mono text-xs uppercase tracking-[0.25em] text-text-muted">
            Sector Rotation · Economic Cycle
          </div>
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-tight text-text-primary md:text-4xl">
              Rotation
              <span className="block text-accent-blue">Mindmap</span>
            </h1>
            <p className="mt-2 text-sm leading-6 text-text-secondary">
              Visual guide to the economic cycle. Sectors rotate through Recovery → Expansion → Peak → Recession.
              Identify where we are now and which sectors to accumulate.
            </p>
            <p className="mt-2 font-mono text-xs text-text-muted">
              Updated: {data?.updatedAt ? new Date(data.updatedAt).toLocaleString("en-US") : "…"}
              {" · "}{data ? `${data.sectors.filter((s) => s.source === "live").length} live / ${data.sectors.filter((s) => s.source === "reference").length} reference` : ""} · Refreshes every 2 min
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <MarketStatus />
            </div>
            {data?.warnings?.map((w) => (
              <div key={w} className="mt-3 rounded-xl border border-accent-amber/30 bg-accent-amber/10 px-3 py-2 font-mono text-xs text-accent-amber">
                ⚠️ {w}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Flow Diagram ─── */}
      <div className="hidden items-center justify-center gap-2 text-center sm:flex">
        {STAGES.map((st, i) => (
          <div key={st.name} className="flex items-center gap-2">
            <div className={`rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold ${
              i === leadingStageIdx ? `${st.border} ${st.bg} ${st.text}` : "border-bg-border text-text-muted"
            }`}>
              {st.icon} {st.name}
            </div>
            {i < STAGES.length - 1 && <span className="text-text-muted text-lg">→</span>}
          </div>
        ))}
        <div className="ml-2 rounded-full border border-accent-green/30 bg-accent-green/10 px-2 py-0.5 font-mono text-[11px] text-accent-green animate-pulse">
          🔄 Cycle repeats
        </div>
      </div>

      {/* ─── Stage Columns ─── */}
      <div className="grid gap-4 md:grid-cols-4">
        {STAGES.map((stage, stageIdx) => {
          const isLeading = stageIdx === leadingStageIdx
          const avgDD = stageAvg[stageIdx] ?? 0
          const ddStyle = getDrawdownStyle(avgDD)

          return (
            <div
              key={stage.name}
              className={`relative rounded-2xl border ${isLeading ? `${stage.border} ${stage.bg}` : "border-bg-border bg-bg-card"} p-4 transition-all ${isLeading ? "ring-1 ring-accent-green/20" : ""}`}
            >
              {/* Stage header */}
              <div className="text-center">
                <div className="text-2xl">{stage.icon}</div>
                <div className={`mt-1 font-display text-sm font-bold ${isLeading ? stage.text : "text-text-primary"}`}>
                  {stage.name}
                  {isLeading && <span className="ml-1.5 text-[10px] opacity-60">← NOW</span>}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-text-muted">{stage.desc}</div>
                <div className={`mt-1.5 inline-block rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${ddStyle.bg} ${ddStyle.text}`}>
                  −{Math.abs(avgDD).toFixed(1)}% avg
                </div>
              </div>

              {/* Divider */}
              <div className={`my-3 h-px ${isLeading ? `bg-${stage.color}/20` : "bg-bg-border"}`} />

              {/* Sector cards */}
              <div className="space-y-2">
                {stage.tickers.map((ticker) => {
                  const s = sectorMap.get(ticker)
                  if (!s) return null
                  const style = getDrawdownStyle(s.drawdownPct)
                  const trend = getTrend(s.sparkline)
                  return (
                    <div key={ticker} className={`rounded-xl border ${style.bg} p-3`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{s.icon}</span>
                          <div>
                            <div className="font-mono text-xs font-semibold text-text-primary">{ticker}</div>
                            <div className="font-mono text-[10px] text-text-muted">{SECTOR_SHORT_NAMES[ticker] ?? ticker}</div>
                          </div>
                        </div>
                        <div className={`font-display text-base font-bold ${style.text}`}>
                          −{Math.abs(s.drawdownPct).toFixed(1)}%
                        </div>
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className={`font-mono text-xs ${TREND_COLOR[trend]}`}>
                          {TREND_ICON[trend]}
                        </span>
                        <span className="font-mono text-[10px] text-text-muted">
                          ${s.currentPrice.toFixed(2)}
                        </span>
                      </div>
                      <MiniSparkline data={s.sparkline} id={ticker} color={getSparklineColor(s.sparkline)} />
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* ─── Legend ─── */}
      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <h3 className="font-display text-sm font-bold text-text-primary">How the cycle works</h3>
        <div className="mt-3 grid gap-3 text-sm leading-6 text-text-secondary sm:grid-cols-2">
          <div>
            <p>Capital rotates between sectors as the economy moves through 4 stages. The <strong className="text-accent-green">highlighted</strong> stage is where the lowest average drawdown sits — a signal for where momentum currently is.</p>
          </div>
          <div className="rounded-xl border border-bg-border bg-bg-base p-3">
            <div className="font-mono text-xs uppercase tracking-widest text-text-muted">How to read</div>
            <ul className="mt-1.5 space-y-1 text-xs">
              <li>• <span className="text-accent-green">↑ Up</span> / <span className="text-accent-red">↓ Down</span> = sparkline trend (30d)</li>
              <li>• % = drawdown from 52-week high</li>
              <li>• Lower drawdown = closer to recent peak</li>
              <li>• Use alongside <a href="/" className="text-accent-blue underline">Accumulation Radar</a> for entry timing</li>
            </ul>
          </div>
        </div>
        <div className="mt-3 border-t border-bg-border pt-3 text-xs text-text-muted">
          Data via Yahoo Finance · ~2min refresh · Not financial advice
        </div>
      </section>
    </div>
  )
}
