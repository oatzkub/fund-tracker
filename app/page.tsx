"use client"

import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import { FIB_LEVELS, getDrawdownStyle, type FibZone } from "@/lib/dashboard-data"

interface SparklinePoint {
  t: number
  p: number
}

interface AssetBase {
  icon: string
  currentPrice: number
  referenceHigh: number
  highLabel: string
  refAth: number | null
  refAthDate: string | null
  athDate: string
  drawdownPct: number
  fibZone: FibZone
  sparkline: SparklinePoint[]
  source: string
}

interface CryptoAsset extends AssetBase {
  id: string
  symbol: string
  name: string
}

interface SectorAsset extends AssetBase {
  ticker: string
  name: string
}

interface ATHResponse {
  cryptos: CryptoAsset[]
  sectors: SectorAsset[]
  stats: { total: number; avgDrawdown: number; cryptoCount: number; sectorCount: number }
  updatedAt: string
}

const CHART_COLORS = {
  green: "#00e5a0",
  amber: "#fbbf24",
  blue: "#38bdf8",
  purple: "#a78bfa",
  red: "#ff4d6d",
}

function getChartColor(drawdownPct: number): string {
  if (drawdownPct <= 23.6) return CHART_COLORS.green
  if (drawdownPct <= 38.2) return CHART_COLORS.amber
  if (drawdownPct <= 50) return CHART_COLORS.blue
  if (drawdownPct <= 61.8) return CHART_COLORS.purple
  return CHART_COLORS.red
}

function getZoneLabel(drawdownPct: number): { label: string; action: string } {
  if (drawdownPct <= 23.6) return { label: "Near ATH", action: "Hold / Wait" }
  if (drawdownPct <= 38.2) return { label: "Mild Dip", action: "Watch" }
  if (drawdownPct <= 50)   return { label: "Correction", action: "DCA Start" }
  if (drawdownPct <= 61.8) return { label: "Deep", action: "DCA Heavy" }
  if (drawdownPct <= 78.6) return { label: "Extreme", action: "Accumulate" }
  return { label: "Capitulation", action: "Max Accumulate" }
}

const ZONE_META = [
  { key: "near",  max: 23.6, label: "Near ATH",   color: "bg-accent-green",  text: "text-accent-green",  action: "Hold" },
  { key: "mild",  max: 38.2, label: "Mild Dip",   color: "bg-accent-amber",  text: "text-accent-amber",  action: "Watch" },
  { key: "corr",  max: 50,   label: "Correction", color: "bg-accent-blue",   text: "text-accent-blue",   action: "Start DCA" },
  { key: "deep",  max: 61.8, label: "Deep",       color: "bg-accent-purple", text: "text-accent-purple", action: "DCA Heavy" },
  { key: "extr",  max: 78.6, label: "Extreme",    color: "bg-accent-red",    text: "text-accent-red",    action: "Accumulate" },
  { key: "cap",   max: 999,  label: "Capitulation",color: "bg-red-700",      text: "text-red-700",       action: "Max Accum." },
]

function MiniSparkline({ data, color, id }: { data: SparklinePoint[]; color: string; id: string }) {
  if (!data || data.length < 2) return null
  const gradId = `spark-grad-${id}`
  return (
    <div className="mt-2 h-10 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="p"
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#${gradId})`}
            isAnimationActive={false}
            dot={false}
            activeDot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function FibBar({ drawdownPct }: { drawdownPct: number }) {
  const pct = Math.min(drawdownPct, 100)
  return (
    <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg-base">
      {FIB_LEVELS.map((level, i) => {
        const prev = i === 0 ? 0 : FIB_LEVELS[i - 1]
        const colors = ["bg-accent-green/40", "bg-accent-amber/30", "bg-accent-blue/30", "bg-accent-purple/30", "bg-accent-red/30"]
        return (
          <div key={level} className={`absolute inset-y-0 ${colors[i]}`}
            style={{ left: `${prev * 100}%`, width: `${(level - prev) * 100}%` }}
          />
        )
      })}
      <div className="absolute inset-y-0 bg-accent-red/40" style={{ left: "78.6%", width: "21.4%" }} />
      <div className="absolute top-0 h-full w-0.5 rounded-full bg-white shadow-sm shadow-white/50" style={{ left: `${pct}%` }} />
    </div>
  )
}

function AssetCard({ icon, name, ticker, currentPrice, referenceHigh, highLabel, refAth, refAthDate, athDate, drawdownPct, sparkline }: {
  icon: string
  name: string
  ticker: string
  currentPrice: number
  referenceHigh: number
  highLabel: string
  refAth: number | null
  refAthDate: string | null
  athDate: string
  drawdownPct: number
  sparkline: SparklinePoint[]
}) {
  const style = getDrawdownStyle(drawdownPct)
  const chartColor = getChartColor(drawdownPct)
  const zone = getZoneLabel(drawdownPct)

  return (
    <div className={`group relative overflow-hidden rounded-2xl border border-bg-border ${style.bg} p-4 transition-all hover:border-opacity-60`}>
      <div className="flex items-start justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-base/80 text-lg">
          {icon}
        </div>
        <div className="text-right">
          <div className="font-mono text-xs font-semibold text-text-primary">{ticker}</div>
          <div className="font-mono text-[10px] text-text-muted">{name}</div>
        </div>
      </div>

      <div className="mt-3">
        <div className="font-display text-xl font-bold text-text-primary">
          ${currentPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <div className="mt-0.5 font-mono text-[10px] text-text-muted">
          {highLabel}: ${referenceHigh.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {athDate}
          {refAth != null && highLabel !== "ATH" && (
            <span className="ml-1.5">· ATH: ${refAth.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({refAthDate})</span>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between">
        <div className={`font-display text-lg font-bold ${style.text}`}>
          {drawdownPct > 0 ? "−" : ""}{Math.abs(drawdownPct).toFixed(1)}%
        </div>
        <div className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider ${style.bg} ${style.text}`}>
          Fib {drawdownPct <= 23.6 ? "0.236" : drawdownPct <= 38.2 ? "0.382" : drawdownPct <= 50 ? "0.5" : drawdownPct <= 61.8 ? "0.618" : "0.786"}
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-1.5">
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${style.text.replace("text", "bg")}`} />
        <span className="font-mono text-[10px] text-text-muted">{zone.label}</span>
        <span className="ml-auto rounded border border-bg-border px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-text-muted">
          {zone.action}
        </span>
      </div>

      <MiniSparkline data={sparkline} color={chartColor} id={ticker} />

      <FibBar drawdownPct={drawdownPct} />
      <div className="mt-1.5 flex justify-between font-mono text-[8px] text-text-muted">
        <span>ATH</span><span>23.6%</span><span>38.2%</span><span>50%</span><span>61.8%</span><span>78.6%</span>
      </div>
    </div>
  )
}

function StatCard({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`rounded-xl border border-bg-border bg-bg-card p-3 text-center ${className}`}>
      <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted">{label}</div>
      <div className="mt-1 font-display text-xl font-bold text-text-primary">{value}</div>
    </div>
  )
}

export default function ATHDashboard() {
  const [data, setData] = useState<ATHResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => {
      fetch("/api/ath")
        .then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))
        .then((d) => { if (alive) setData(d) })
        .catch((e) => { if (alive) setError(String(e)) })
        .finally(() => { if (alive) setLoading(false) })
    }
    load()
    const interval = setInterval(load, 60000)
    return () => { alive = false; clearInterval(interval) }
  }, [])

  const zoneCounts = useMemo(() => {
    if (!data) return ZONE_META.map((z) => ({ ...z, count: 0 }))
    const all = [...data.cryptos, ...data.sectors] as { drawdownPct: number }[]
    return ZONE_META.map((z, idx) => {
      const prevMax = idx === 0 ? -Infinity : ZONE_META[idx - 1].max
      return { ...z, count: all.filter((a) => a.drawdownPct > prevMax && a.drawdownPct <= z.max).length }
    })
  }, [data])

  const gold = useMemo(() => data?.sectors.find((s) => s.ticker === "GLD"), [data])
  const etfs = useMemo(() => data?.sectors.filter((s) => s.ticker !== "GLD") ?? [], [data])

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <div className="font-display text-3xl font-bold text-text-muted animate-pulse">Loading...</div>
          <div className="mt-2 font-mono text-xs text-text-muted">Fetching accumulation data</div>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-2xl border border-accent-red/30 bg-accent-red/10 px-8 py-6 text-center">
          <div className="font-display text-xl font-bold text-accent-red">Unable to load data</div>
          <div className="mt-2 font-mono text-xs text-text-muted">{error ?? "Unknown error"}</div>
        </div>
      </div>
    )
  }

  const { cryptos, stats } = data
  const ddColor = getDrawdownStyle(stats.avgDrawdown)
  const liveCount = etfs.filter((s) => s.source === "live").length

  return (
    <div className="space-y-8">

      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden rounded-3xl border border-bg-border bg-gradient-to-br from-bg-card via-bg-card to-bg-base p-6 md:p-8">
        <div className="absolute inset-0 bg-grid-pattern opacity-30" />
        <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-accent-purple/8 blur-3xl" />
        <div className="absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-accent-amber/8 blur-3xl" />
        <div className="relative space-y-5">
          <div className="inline-flex rounded-full border border-bg-border bg-bg-base/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.25em] text-text-muted">
            Long-Term Accumulation · Fibonacci Buy Zones
          </div>
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl font-bold leading-tight text-text-primary md:text-4xl">
              Accumulation
              <span className="block text-accent-amber">Radar</span>
            </h1>
            <p className="mt-2 text-sm leading-6 text-text-secondary">
              Open periodically to check if assets have pulled back to key Fibonacci levels.
              Deeper drawdown = better entry for long-term DCA. Gold, crypto, and 11 global sectors covered.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <StatCard label="Assets Tracked" value={String(stats.total)} />
            <StatCard label="Crypto" value={String(stats.cryptoCount)} />
            <StatCard label="Sectors + Gold" value={`${stats.sectorCount} (${liveCount} live)`} />
            <div className={`rounded-xl border border-bg-border ${ddColor.bg} p-3 text-center`}>
              <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted">Avg Drawdown</div>
              <div className={`mt-1 font-display text-xl font-bold ${ddColor.text}`}>
                −{Math.abs(stats.avgDrawdown).toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Zone Distribution ─── */}
      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-bold text-text-primary">Accumulation Zones</h3>
          <span className="font-mono text-[10px] text-text-muted">How many assets sit in each Fib zone</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {zoneCounts.map((z) => (
            <div key={z.key} className="rounded-lg border border-bg-border bg-bg-base p-2.5 text-center">
              <div className={`mx-auto h-2 w-8 rounded-full ${z.color}/50`} />
              <div className={`mt-1.5 font-mono text-[9px] uppercase tracking-wider ${z.text}`}>{z.label}</div>
              <div className="font-display text-lg font-bold text-text-primary">{z.count}</div>
              <div className="font-mono text-[8px] text-text-muted">{z.action}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Crypto ─── */}
      {cryptos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-text-primary">Cryptocurrencies</h2>
            <span className="rounded bg-accent-green/10 px-1.5 py-0.5 font-mono text-[10px] text-accent-green">Live</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {cryptos.map((c) => (
              <AssetCard key={c.id} icon={c.icon} name={c.name} ticker={c.symbol}
                currentPrice={c.currentPrice} referenceHigh={c.referenceHigh} highLabel={c.highLabel}
                refAth={c.refAth} refAthDate={c.refAthDate} athDate={c.athDate}
                drawdownPct={c.drawdownPct} sparkline={c.sparkline} />
            ))}
          </div>
        </section>
      )}

      {/* ─── Gold ─── */}
      {gold && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-text-primary">Commodities</h2>
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${gold.source === "live" ? "bg-accent-green/10 text-accent-green" : "bg-accent-amber/10 text-accent-amber"}`}>
              {gold.source === "live" ? "Live" : "Reference"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            <AssetCard icon={gold.icon} name={gold.name} ticker={gold.ticker}
              currentPrice={gold.currentPrice} referenceHigh={gold.referenceHigh} highLabel={gold.highLabel}
              refAth={gold.refAth} refAthDate={gold.refAthDate} athDate={gold.athDate}
              drawdownPct={gold.drawdownPct} sparkline={gold.sparkline} />
          </div>
        </section>
      )}

      {/* ─── Global Sectors ─── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-lg font-bold text-text-primary">Global Sector ETFs</h2>
          <span className="rounded bg-accent-amber/10 px-1.5 py-0.5 font-mono text-[10px] text-accent-amber">
            {liveCount > 0 ? `${liveCount}/11 Live` : "Reference"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {etfs.map((s) => (
            <AssetCard key={s.ticker} icon={s.icon} name={s.name} ticker={s.ticker}
              currentPrice={s.currentPrice} referenceHigh={s.referenceHigh} highLabel={s.highLabel}
              refAth={s.refAth} refAthDate={s.refAthDate} athDate={s.athDate}
              drawdownPct={s.drawdownPct} sparkline={s.sparkline} />
          ))}
        </div>
      </section>

      {/* ─── Legend ─── */}
      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <h3 className="font-display text-sm font-bold text-text-primary">How to use this dashboard</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm leading-6 text-text-secondary">
              <strong className="text-text-primary">Fibonacci levels</strong> measure how far an asset has fallen from its all-time high.
              The deeper the retracement, the better the potential entry for long-term accumulation.
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { level: "23.6%", color: "bg-accent-green", desc: "Near ATH" },
                { level: "38.2%", color: "bg-accent-amber", desc: "Mild dip" },
                { level: "50%",   color: "bg-accent-blue",  desc: "Correction — consider DCA" },
                { level: "61.8%", color: "bg-accent-purple",desc: "Golden ratio — heavy DCA" },
                { level: "78.6%", color: "bg-accent-red",   desc: "Deep value — accumulate" },
              ].map((f) => (
                <div key={f.level} className="flex items-center gap-1.5 rounded-lg border border-bg-border bg-bg-base px-2.5 py-1.5">
                  <span className={`h-2 w-2 rounded-full ${f.color}`} />
                  <span className="font-mono text-[10px] text-text-primary">{f.level}</span>
                  <span className="font-mono text-[9px] text-text-muted">{f.desc}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2 rounded-xl border border-bg-border bg-bg-base p-4">
            <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted">Suggested Strategy</div>
            <ul className="space-y-1.5 text-sm leading-6 text-text-secondary">
              <li>• <strong className="text-accent-green">DCA Start</strong> (38.2–50%): Begin accumulating small positions</li>
              <li>• <strong className="text-accent-purple">DCA Heavy</strong> (50–61.8%): Increase position size</li>
              <li>• <strong className="text-accent-red">Accumulate</strong> (61.8%+): Max allocation — these are rare events</li>
              <li>• Portfolio: 60% sectors + 20% crypto + 20% gold as core</li>
            </ul>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-bg-border pt-3 text-[11px] text-text-muted">
          <span>Crypto via <span className="text-accent-green">CoinGecko</span> · ~60s refresh</span>
          <span>ETF prices via <span className="text-accent-blue">stockprices.dev</span></span>
          <span>Sparkline via <span className="text-accent-blue">Yahoo Finance</span></span>
          <span>ATH is <span className="text-accent-amber">reference data</span></span>
          <span>Not financial advice</span>
        </div>
      </section>
    </div>
  )
}
