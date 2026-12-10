"use client"

import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import {
  FIB_LEVELS, getDrawdownStyle, nearestSupport, nearestSupportKey,
  supportLabel, type FibZone,
} from "@/lib/dashboard-data"
import MarketStatus from "@/components/market-status"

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
  ema50: number | null
  ema200: number | null
  rsi: number | null
  poc: { price: number } | null
  dcaMultiplier: number
  dcaStatus: string
  marketCap: number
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

interface TargetAsset extends AssetBase {
  ticker: string
  name: string
}

interface ATHResponse {
  targetAssets: TargetAsset[]
  cryptos: CryptoAsset[]
  sectors: SectorAsset[]
  stats: { total: number; avgDrawdown: number; cryptoCount: number; sectorCount: number; targetCount: number }
  warnings?: string[]
  updatedAt: string
}

const CHART_COLORS = {
  green: "#00e5a0",
  amber: "#fbbf24",
  blue: "#38bdf8",
  purple: "#a78bfa",
  red: "#ff4d6d",
}

function getTrendColor(sparkline: SparklinePoint[]): string {
  if (!sparkline || sparkline.length < 2) return "#8888aa"
  const first = sparkline[0].p
  const last = sparkline[sparkline.length - 1].p
  return last >= first ? CHART_COLORS.green : CHART_COLORS.red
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

function AssetCard({
  icon,
  name,
  ticker,
  currentPrice,
  referenceHigh,
  highLabel,
  refAth,
  refAthDate,
  athDate,
  drawdownPct,
  sparkline,
  ema50,
  ema200,
  rsi,
  poc,
  dcaMultiplier,
  dcaStatus
}: {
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
  ema50: number | null
  ema200: number | null
  rsi: number | null
  poc: { price: number } | null
  dcaMultiplier: number
  dcaStatus: string
}) {
  const style = getDrawdownStyle(drawdownPct)
  const chartColor = getTrendColor(sparkline)
  const zone = getZoneLabel(drawdownPct)
  // Long-term supports: EMA 50/200 and the 5y volume-profile POC. A level
  // below the price is support (รับ, green), above it is resistance
  // (ต้าน, red). The closest support below the price is marked ใกล้สุด.
  const distLabel = (levelPrice: number) => supportLabel(currentPrice, levelPrice)
  // Support prices are green, resistance prices are red.
  const levelColor = (levelPrice: number) =>
    currentPrice >= levelPrice ? "text-accent-green" : "text-accent-red"
  const nearestKey = nearestSupportKey(currentPrice, [
    { key: "ema50", price: ema50 },
    { key: "ema200", price: ema200 },
    { key: "poc", price: poc?.price ?? null },
  ])
  const nearest = nearestSupport(currentPrice, [ema50, ema200, poc?.price ?? null])
  const nearestLabel = nearestKey === "ema50" ? "EMA 50" : nearestKey === "ema200" ? "EMA 200" : "POC 5y"
  const nearestBadge = (key: string) =>
    nearestKey === key ? <span className="font-semibold text-accent-blue"> · ใกล้สุด</span> : null
  // Compact card: only the essentials show by default (nearest support +
  // DCA verdict). The full EMA / POC / RSI rows live behind รายละเอียด.
  const [expanded, setExpanded] = useState(false)
  const fmtPrice = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  return (
    <div className={`group relative overflow-hidden rounded-2xl border border-bg-border ${style.bg} p-4 transition-all hover:border-opacity-60`}>
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg-base/80 text-lg">
          {icon}
        </div>
        <div className="min-w-0 flex-1 text-right">
          <div className="font-mono text-xs font-semibold text-text-primary">{ticker}</div>
          <div className="font-mono text-[10px] leading-tight text-text-muted truncate" title={name}>{name}</div>
        </div>
      </div>

      <div className="mt-3">
        <div className="font-display text-xl font-bold text-text-primary">
          ${currentPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <div className="mt-0.5 font-mono text-xs text-text-muted">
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
        <div className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wider ${style.bg} ${style.text}`}>
          Fib {drawdownPct <= 23.6 ? "0.236" : drawdownPct <= 38.2 ? "0.382" : drawdownPct <= 50 ? "0.5" : drawdownPct <= 61.8 ? "0.618" : "0.786"}
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-1.5">
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${style.text.replace("text", "bg")}`} />
        <span className="font-mono text-xs text-text-muted">{zone.label}</span>
        <span className="ml-auto rounded border border-bg-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-text-muted">
          {zone.action}
        </span>
      </div>

      <MiniSparkline data={sparkline} color={chartColor} id={ticker} />

      <FibBar drawdownPct={drawdownPct} />
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-text-muted">
        <span>ATH</span><span>23.6%</span><span>38.2%</span><span>50%</span><span>61.8%</span><span>78.6%</span>
      </div>

      {/* Compact essentials: nearest support + expandable details */}
      <div className="mt-2.5 border-t border-bg-border/30 pt-2 font-mono text-[11px] text-text-secondary space-y-1.5">
        <div className="flex justify-between">
          <span>รับใกล้สุด</span>
          {nearest ? (
            <span className="font-semibold text-accent-green">
              {nearestLabel} {fmtPrice(nearest.price)}{" "}
              <span className="font-normal whitespace-nowrap">· {distLabel(nearest.price)}</span>
              <span className="font-semibold text-accent-blue"> · ใกล้สุด</span>
            </span>
          ) : (
            <span className="text-text-muted">ไม่มีแนวรับใต้ราคา</span>
          )}
        </div>

        {expanded ? (
          <>
            <div className="flex justify-between">
              <span>W.EMA 50</span>
              <span className={`font-semibold ${ema50 && currentPrice >= ema50 ? "text-accent-green" : "text-accent-red"}`}>
                {ema50 ? `${fmtPrice(ema50)}` : "N/A"}
                {ema50 && (currentPrice >= ema50 ? " ▲" : " ▼")}
                {ema50 ? <span className="font-normal whitespace-nowrap"> · {distLabel(ema50)}</span> : null}
                {ema50 ? nearestBadge("ema50") : null}
              </span>
            </div>
            <div className="flex justify-between">
              <span>W.EMA 200</span>
              <span className={`font-semibold ${ema200 && currentPrice >= ema200 ? "text-accent-green" : "text-accent-red"}`}>
                {ema200 ? `${fmtPrice(ema200)}` : "N/A"}
                {ema200 && (currentPrice >= ema200 ? " ▲" : " ▼")}
                {ema200 ? <span className="font-normal whitespace-nowrap"> · {distLabel(ema200)}</span> : null}
                {ema200 ? nearestBadge("ema200") : null}
              </span>
            </div>
            {poc ? (
              <div className="flex justify-between">
                <span>POC 5y</span>
                <span className={`font-semibold ${levelColor(poc.price)}`}>
                  {fmtPrice(poc.price)} <span className="font-normal whitespace-nowrap">· {distLabel(poc.price)}</span>
                  {nearestBadge("poc")}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span>Structure</span>
              {ema50 && ema200 ? (
                ema50 >= ema200 ? (
                  <span className="font-bold text-accent-green">Golden ▲</span>
                ) : (
                  <span className="font-bold text-accent-red">Death ▼</span>
                )
              ) : (
                <span className="text-text-muted">N/A</span>
              )}
            </div>
            <div className="flex justify-between">
              <span>W.RSI (14)</span>
              <span className={`font-semibold ${rsi && rsi <= 45 ? "text-accent-green" : rsi && rsi >= 70 ? "text-accent-red" : "text-text-primary"}`}>
                {rsi ? rsi.toFixed(1) : "N/A"}
                {rsi && rsi <= 30 ? <span> · Oversold</span> : rsi && rsi <= 40 ? <span className="font-normal text-text-muted"> · ใกล้ Oversold</span> : null}
              </span>
            </div>
          </>
        ) : null}

        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full rounded-md border border-bg-border/50 bg-bg-base/60 py-1 text-center font-mono text-[10px] text-text-muted hover:text-text-primary"
        >
          {expanded ? "ซ่อนรายละเอียด ▴" : "รายละเอียด ▸"}
        </button>

        {/* DCA Multiplier Badge */}
        <div className="mt-2 flex items-center justify-between rounded-lg bg-bg-base/80 p-1.5 border border-bg-border/50 text-[11px]">
          <span className="text-text-secondary uppercase text-[10px] tracking-wider">DCA Action</span>
          <div className="flex items-center gap-1.5">
            <span className={`font-bold rounded-md px-1.5 py-0.5 text-[11px] ${
              dcaMultiplier >= 1.7 
                ? "bg-accent-green/20 text-accent-green border border-accent-green/30" 
                : dcaMultiplier >= 1.2 
                ? "bg-accent-blue/20 text-accent-blue border border-accent-blue/30" 
                : dcaMultiplier >= 0.9 
                ? "bg-bg-card text-text-primary border border-bg-border" 
                : "bg-accent-red/20 text-accent-red border border-accent-red/30"
            }`}>
              {dcaMultiplier.toFixed(1)}x
            </span>
            <span className={`font-semibold text-[10px] uppercase tracking-wider ${
              dcaMultiplier >= 1.7 
                ? "text-accent-green" 
                : dcaMultiplier >= 1.2 
                ? "text-accent-blue" 
                : dcaMultiplier >= 0.9 
                ? "text-text-secondary" 
                : "text-accent-red"
            }`}>
              {dcaStatus}
            </span>
          </div>
        </div>

        {/* 3-Dot scorecard */}
        <div className="mt-2 flex items-center justify-center gap-3.5 border-t border-bg-border/30 pt-2 font-mono text-[10px] text-text-muted">
          {/* FIB dot */}
          <div className="flex items-center gap-1">
            <span className={`h-1.5 w-1.5 rounded-full ${drawdownPct >= 38.2 ? "bg-accent-green animate-pulse" : "bg-accent-red"}`} />
            <span>FIB</span>
          </div>
          {/* CROSS dot */}
          <div className="flex items-center gap-1">
            <span className={`h-1.5 w-1.5 rounded-full ${ema50 && ema200 && ema50 >= ema200 ? "bg-accent-green" : "bg-accent-red"}`} />
            <span>CROSS</span>
          </div>
          {/* RSI dot */}
          <div className="flex items-center gap-1">
            <span className={`h-1.5 w-1.5 rounded-full ${rsi && rsi <= 45 ? "bg-accent-green animate-pulse" : "bg-accent-red"}`} />
            <span>RSI</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`rounded-xl border border-bg-border bg-bg-card p-3 text-center ${className}`}>
      <div className="font-mono text-xs uppercase tracking-widest text-text-muted">{label}</div>
      <div className="mt-1 font-display text-xl font-bold text-text-primary">{value}</div>
    </div>
  )
}

type SortType = "drawdown" | "dca" | "name" | "marketcap" | "nearest"

function SortControls({ value, onChange }: { value: SortType; onChange: (val: SortType) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-lg bg-bg-base p-0.5 border border-bg-border text-[11px] font-mono">
      <button
        onClick={() => onChange("drawdown")}
        className={`rounded-md px-2 py-0.5 transition-all ${value === "drawdown" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
      >
        Drawdown
      </button>
      <button
        onClick={() => onChange("dca")}
        className={`rounded-md px-2 py-0.5 transition-all ${value === "dca" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
      >
        DCA
      </button>
      <button
        onClick={() => onChange("name")}
        className={`rounded-md px-2 py-0.5 transition-all ${value === "name" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
      >
        Name
      </button>
      <button
        onClick={() => onChange("marketcap")}
        className={`rounded-md px-2 py-0.5 transition-all ${value === "marketcap" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
      >
        Market Cap
      </button>
      <button
        onClick={() => onChange("nearest")}
        className={`rounded-md px-2 py-0.5 transition-all ${value === "nearest" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
      >
        Nearest Support
      </button>
    </div>
  )
}

export default function ATHDashboard() {
  const [data, setData] = useState<ATHResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cryptoSort, setCryptoSort] = useState<SortType>("nearest")
  const [etfSort, setEtfSort] = useState<SortType>("nearest")
  const [targetSort, setTargetSort] = useState<SortType>("nearest")
  // Cards vs table view. Table shows all 29 assets in one sortable list.
  const [view, setView] = useState<"cards" | "table">("cards")
  const [tableSort, setTableSort] = useState<{ key: "name" | "price" | "drawdown" | "nearest" | "dca" | "rsi"; dir: 1 | -1 }>({ key: "nearest", dir: 1 })

  useEffect(() => {
    let alive = true
    const load = () => {
      fetch("/api/ath", { cache: "no-store" })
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
    const all = [...data.targetAssets, ...data.cryptos, ...data.sectors] as { drawdownPct: number }[]
    return ZONE_META.map((z, idx) => {
      const prevMax = idx === 0 ? -Infinity : ZONE_META[idx - 1].max
      return { ...z, count: all.filter((a) => a.drawdownPct > prevMax && a.drawdownPct <= z.max).length }
    })
  }, [data])

  const targetAssets = useMemo(() => data?.targetAssets ?? [], [data])

  const sortedTargetAssets = useMemo(() => {
    const list = [...targetAssets]
    if (targetSort === "drawdown") {
      return list.sort((a, b) => b.drawdownPct - a.drawdownPct)
    }
    if (targetSort === "dca") {
      return list.sort((a, b) => b.dcaMultiplier - a.dcaMultiplier)
    }
    if (targetSort === "name") {
      return list.sort((a, b) => a.ticker.localeCompare(b.ticker))
    }
    if (targetSort === "marketcap") {
      return list.sort((a, b) => b.marketCap - a.marketCap)
    }
    if (targetSort === "nearest") {
      return list.sort((a, b) => {
        const da = nearestSupport(a.currentPrice, [a.ema50, a.ema200, a.poc?.price ?? null])?.distancePct ?? Infinity
        const db = nearestSupport(b.currentPrice, [b.ema50, b.ema200, b.poc?.price ?? null])?.distancePct ?? Infinity
        return da - db
      })
    }
    return list
  }, [targetAssets, targetSort])

  const coreAssets = useMemo(() => {
    if (!data) return []
    const list = data.cryptos.map((c) => ({ ...c, keyId: c.id, tickerVal: c.symbol }))
    const gld = data.sectors.find((s) => s.ticker === "GLDM")
    const thb = data.sectors.find((s) => s.ticker === "USDTHB=X")
    if (gld) {
      list.push({ ...gld, keyId: gld.ticker, tickerVal: gld.ticker } as any)
    }
    if (thb) {
      list.push({ ...thb, keyId: thb.ticker, tickerVal: "USD/THB" } as any)
    }
    return list
  }, [data])
  const etfs = useMemo(() => data?.sectors.filter((s) => s.ticker !== "GLDM" && s.ticker !== "USDTHB=X") ?? [], [data])

  const sortedCoreAssets = useMemo(() => {
    const list = [...coreAssets]
    if (cryptoSort === "drawdown") {
      return list.sort((a, b) => b.drawdownPct - a.drawdownPct)
    }
    if (cryptoSort === "dca") {
      return list.sort((a, b) => b.dcaMultiplier - a.dcaMultiplier)
    }
    if (cryptoSort === "name") {
      return list.sort((a, b) => a.tickerVal.localeCompare(b.tickerVal))
    }
    if (cryptoSort === "marketcap") {
      return list.sort((a, b) => b.marketCap - a.marketCap)
    }
    if (cryptoSort === "nearest") {
      return list.sort((a, b) => {
        const da = nearestSupport(a.currentPrice, [a.ema50, a.ema200, a.poc?.price ?? null])?.distancePct ?? Infinity
        const db = nearestSupport(b.currentPrice, [b.ema50, b.ema200, b.poc?.price ?? null])?.distancePct ?? Infinity
        return da - db
      })
    }
    return list
  }, [coreAssets, cryptoSort])

  const sortedEtfs = useMemo(() => {
    const list = [...etfs]
    if (etfSort === "drawdown") {
      return list.sort((a, b) => b.drawdownPct - a.drawdownPct)
    }
    if (etfSort === "dca") {
      return list.sort((a, b) => b.dcaMultiplier - a.dcaMultiplier)
    }
    if (etfSort === "name") {
      return list.sort((a, b) => a.ticker.localeCompare(b.ticker))
    }
    if (etfSort === "marketcap") {
      return list.sort((a, b) => b.marketCap - a.marketCap)
    }
    if (etfSort === "nearest") {
      return list.sort((a, b) => {
        const da = nearestSupport(a.currentPrice, [a.ema50, a.ema200, a.poc?.price ?? null])?.distancePct ?? Infinity
        const db = nearestSupport(b.currentPrice, [b.ema50, b.ema200, b.poc?.price ?? null])?.distancePct ?? Infinity
        return da - db
      })
    }
    return list
  }, [etfs, etfSort])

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
  const allAssets = [...data.targetAssets, ...data.cryptos, ...data.sectors]
  const liveAssets = allAssets.filter((a) => a.source === "live").length
  const yahooAssets = allAssets.filter((a) => a.source === "yahoo").length
  const refAssets = allAssets.filter((a) => a.source === "reference").length

  // One row per asset for the table view + top picks: nearest long-term
  // support (EMA 50/200 or POC 5y) and its distance.
  const tableRows = allAssets.map((a: any) => {
    const near = nearestSupport(a.currentPrice, [a.ema50, a.ema200, a.poc?.price ?? null])
    const key = nearestSupportKey(a.currentPrice, [
      { key: "ema50", price: a.ema50 },
      { key: "ema200", price: a.ema200 },
      { key: "poc", price: a.poc?.price ?? null },
    ])
    return {
      key: a.ticker ?? a.id,
      // Cards show USD/THB, not the Yahoo ticker USDTHB=X - keep the
      // label consistent everywhere.
      ticker: a.ticker === "USDTHB=X" ? "USD/THB" : (a.ticker ?? a.symbol),
      name: a.name,
      icon: a.icon,
      currentPrice: a.currentPrice,
      drawdownPct: a.drawdownPct,
      dcaMultiplier: a.dcaMultiplier,
      dcaStatus: a.dcaStatus,
      rsi: a.rsi,
      near,
      nearLabel: key === "ema50" ? "EMA 50" : key === "ema200" ? "EMA 200" : "POC 5y",
    }
  })
  const topPicks = tableRows
    .filter((r) => r.near !== null)
    .sort((x, y) => x.near!.distancePct - y.near!.distancePct)
    .slice(0, 5)
  const sortedTableRows = [...tableRows].sort((a, b) => {
    const { key, dir } = tableSort
    if (key === "name") return a.name.localeCompare(b.name) * dir
    if (key === "price") return (a.currentPrice - b.currentPrice) * dir
    if (key === "drawdown") return (b.drawdownPct - a.drawdownPct) * dir
    if (key === "dca") return (b.dcaMultiplier - a.dcaMultiplier) * dir
    if (key === "rsi") return ((a.rsi ?? 999) - (b.rsi ?? 999)) * dir
    // nearest: closest support first; no support below price goes last.
    if (a.near === null && b.near === null) return 0
    if (a.near === null) return 1
    if (b.near === null) return -1
    return (a.near.distancePct - b.near.distancePct) * dir
  })
  const toggleTableSort = (key: typeof tableSort.key) =>
    setTableSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }))
  const sortArrow = (key: typeof tableSort.key) =>
    tableSort.key === key ? (tableSort.dir === 1 ? " ▲" : " ▼") : ""

  return (
    <div className="space-y-8">

      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden rounded-3xl border border-bg-border bg-gradient-to-br from-bg-card via-bg-card to-bg-base p-6 md:p-8">
        <div className="absolute inset-0 bg-grid-pattern opacity-30" />
        <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-accent-purple/8 blur-3xl" />
        <div className="absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-accent-amber/8 blur-3xl" />
        <div className="relative space-y-5">
          <div className="inline-flex rounded-full border border-bg-border bg-bg-base/70 px-3 py-1 font-mono text-xs uppercase tracking-[0.25em] text-text-muted">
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
            <div className="flex flex-wrap gap-2 font-mono text-xs text-text-muted">
              <MarketStatus />
              <span className="rounded-full border border-bg-border bg-bg-base/70 px-2 py-1">
                Updated: {data.updatedAt ? new Date(data.updatedAt).toLocaleString("en-US") : "…"}
              </span>
              <span className="rounded-full border border-bg-border bg-bg-base/70 px-2 py-1">
                Sources: {liveAssets} live{yahooAssets > 0 ? ` · ${yahooAssets} yahoo` : ""} · {refAssets} reference
              </span>
              <span className="rounded-full border border-bg-border bg-bg-base/70 px-2 py-1">Refreshes every 60s</span>
            </div>
            {data.warnings?.map((w) => (
              <div key={w} className="mt-3 rounded-xl border border-accent-amber/30 bg-accent-amber/10 px-3 py-2 font-mono text-xs text-accent-amber">
                ⚠️ {w}
              </div>
            ))}
          </div>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-5">
            <StatCard label="Assets Tracked" value={String(stats.total)} />
            <StatCard label="Target Focus" value={String(stats.targetCount)} />
            <StatCard label="Crypto & Core" value={String(coreAssets.length)} />
            <StatCard label="Sector ETFs" value={`${etfs.length} (${liveCount} live)`} />
            <div className={`rounded-xl border border-bg-border ${ddColor.bg} p-3 text-center col-span-2 sm:col-span-1`}>
              <div className="font-mono text-xs uppercase tracking-widest text-text-muted">Avg Drawdown</div>
              <div className={`mt-1 font-display text-xl font-bold ${ddColor.text}`}>
                −{Math.abs(stats.avgDrawdown).toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Top Picks: closest to support ─── */}
      <section className="rounded-2xl border border-accent-blue/30 bg-accent-blue/5 p-5">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-lg font-bold text-text-primary">Top Picks — ใกล้แนวรับที่สุด</h2>
          <span className="rounded bg-accent-blue/10 px-1.5 py-0.5 font-mono text-xs text-accent-blue">5 ตัว</span>
        </div>
        <p className="mt-1 font-mono text-xs text-text-muted">เรียงจากตัวที่อยู่ใกล้แนวรับระยะยาวที่สุด — เปิดมาดูแค่นี้ก็พอ</p>
        <div className="mt-3 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {topPicks.map((p) => (
            <div key={p.key} className="rounded-xl border border-bg-border bg-bg-card p-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">{p.icon}</span>
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold text-text-primary">{p.ticker}</div>
                  <div className="font-mono text-[10px] text-text-muted truncate" title={p.name}>{p.name}</div>
                </div>
              </div>
              <div className="mt-2 font-display text-lg font-bold text-text-primary">
                ${p.currentPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="mt-1 font-mono text-[11px] font-semibold text-accent-green">
                {p.nearLabel} ${p.near!.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · ห่าง {p.near!.distancePct.toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-[11px] text-text-secondary">
                DCA {p.dcaMultiplier.toFixed(1)}x · {p.dcaStatus}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Zone Distribution ─── */}
      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-bold text-text-primary">Accumulation Zones</h3>
          <span className="font-mono text-xs text-text-muted">How many assets sit in each Fib zone</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {zoneCounts.map((z) => (
            <div key={z.key} className="rounded-lg border border-bg-border bg-bg-base p-2.5 text-center">
              <div className={`mx-auto h-2 w-8 rounded-full ${z.color}/50`} />
              <div className={`mt-1.5 font-mono text-[11px] uppercase tracking-wider ${z.text}`}>{z.label}</div>
              <div className="font-display text-lg font-bold text-text-primary">{z.count}</div>
              <div className="font-mono text-[10px] text-text-muted">{z.action}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── View toggle: cards / table ─── */}
      <div className="flex items-center justify-between gap-4">
        <div className="font-mono text-xs text-text-muted">29 assets · เรียงค่าเริ่มต้น: ใกล้แนวรับที่สุด</div>
        <div className="flex items-center gap-1 rounded-lg bg-bg-base p-0.5 border border-bg-border text-[11px] font-mono">
          <button
            onClick={() => setView("cards")}
            className={`rounded-md px-2 py-0.5 transition-all ${view === "cards" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
          >
            การ์ด
          </button>
          <button
            onClick={() => setView("table")}
            className={`rounded-md px-2 py-0.5 transition-all ${view === "table" ? "bg-bg-card text-text-primary border border-bg-border shadow-sm font-bold" : "text-text-muted hover:text-text-primary"}`}
          >
            ตาราง
          </button>
        </div>
      </div>

      {/* ─── Table view: all 29 assets in one sortable list ─── */}
      {view === "table" && (
        <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-bg-border text-text-muted">
                  <th className="py-2 pr-2"><button onClick={() => toggleTableSort("name")} className="hover:text-text-primary">ชื่อ{sortArrow("name")}</button></th>
                  <th className="py-2 pr-2 text-right"><button onClick={() => toggleTableSort("price")} className="hover:text-text-primary">ราคา{sortArrow("price")}</button></th>
                  <th className="py-2 pr-2 text-right"><button onClick={() => toggleTableSort("drawdown")} className="hover:text-text-primary">Drawdown{sortArrow("drawdown")}</button></th>
                  <th className="py-2 pr-2 text-right"><button onClick={() => toggleTableSort("nearest")} className="hover:text-text-primary">รับใกล้สุด{sortArrow("nearest")}</button></th>
                  <th className="py-2 pr-2 text-right"><button onClick={() => toggleTableSort("dca")} className="hover:text-text-primary">DCA{sortArrow("dca")}</button></th>
                  <th className="py-2 text-right"><button onClick={() => toggleTableSort("rsi")} className="hover:text-text-primary">RSI{sortArrow("rsi")}</button></th>
                </tr>
              </thead>
              <tbody>
                {sortedTableRows.map((r) => (
                  <tr key={r.key} className="border-b border-bg-border/30 text-text-primary">
                    <td className="py-2 pr-2">
                      <span className="mr-1.5">{r.icon}</span>
                      <span className="font-semibold">{r.ticker}</span>{" "}
                      <span className="text-text-muted">{r.name}</span>
                    </td>
                    <td className="py-2 pr-2 text-right">
                      ${r.currentPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 pr-2 text-right font-bold">−{Math.abs(r.drawdownPct).toFixed(1)}%</td>
                    <td className="py-2 pr-2 text-right font-semibold text-accent-green">
                      {r.near ? `${r.nearLabel} $${r.near.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · ห่าง ${r.near.distancePct.toFixed(1)}%` : <span className="text-text-muted">—</span>}
                    </td>
                    <td className="py-2 pr-2 text-right">{r.dcaMultiplier.toFixed(1)}x · {r.dcaStatus}</td>
                    <td className="py-2 text-right">{r.rsi != null ? r.rsi.toFixed(1) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ─── Target Accumulation Assets ─── */}
      {targetAssets.length > 0 && view === "cards" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-text-primary">สินทรัพย์เป้าหมายสะสม (Target Accumulation)</h2>
              <span className="rounded bg-accent-blue/10 px-1.5 py-0.5 font-mono text-xs text-accent-blue">Focus</span>
            </div>
            <SortControls value={targetSort} onChange={setTargetSort} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {sortedTargetAssets.map((t) => (
              <AssetCard key={t.ticker} icon={t.icon} name={t.name} ticker={t.ticker}
                currentPrice={t.currentPrice} referenceHigh={t.referenceHigh} highLabel={t.highLabel}
                refAth={t.refAth} refAthDate={t.refAthDate} athDate={t.athDate}
                drawdownPct={t.drawdownPct} sparkline={t.sparkline}
                ema50={t.ema50} ema200={t.ema200} rsi={t.rsi}
                poc={t.poc}
                dcaMultiplier={t.dcaMultiplier} dcaStatus={t.dcaStatus} />
            ))}
          </div>
        </section>
      )}

      {/* ─── Crypto & Gold ─── */}
      {sortedCoreAssets.length > 0 && view === "cards" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-text-primary">Crypto & Gold & Forex</h2>
              <span className="rounded bg-accent-green/10 px-1.5 py-0.5 font-mono text-xs text-accent-green">Live</span>
            </div>
            <SortControls value={cryptoSort} onChange={setCryptoSort} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {sortedCoreAssets.map((c) => (
              <AssetCard key={c.keyId} icon={c.icon} name={c.name} ticker={c.tickerVal}
                currentPrice={c.currentPrice} referenceHigh={c.referenceHigh} highLabel={c.highLabel}
                refAth={c.refAth} refAthDate={c.refAthDate} athDate={c.athDate}
                drawdownPct={c.drawdownPct} sparkline={c.sparkline}
                ema50={c.ema50} ema200={c.ema200} rsi={c.rsi}
                poc={c.poc}
                dcaMultiplier={c.dcaMultiplier} dcaStatus={c.dcaStatus} />
            ))}
          </div>
        </section>
      )}

      {/* ─── Global Sectors ─── */}
      {view === "cards" && (
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-text-primary">Global Sector ETFs</h2>
            <span className="rounded bg-accent-amber/10 px-1.5 py-0.5 font-mono text-xs text-accent-amber">
              {liveCount > 0 ? `${liveCount}/11 Live` : "Reference"}
            </span>
          </div>
          <SortControls value={etfSort} onChange={setEtfSort} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {sortedEtfs.map((s) => (
            <AssetCard key={s.ticker} icon={s.icon} name={s.name} ticker={s.ticker}
              currentPrice={s.currentPrice} referenceHigh={s.referenceHigh} highLabel={s.highLabel}
              refAth={s.refAth} refAthDate={s.refAthDate} athDate={s.athDate}
              drawdownPct={s.drawdownPct} sparkline={s.sparkline}
              ema50={s.ema50} ema200={s.ema200} rsi={s.rsi}
              poc={s.poc}
              dcaMultiplier={s.dcaMultiplier} dcaStatus={s.dcaStatus} />
          ))}
        </div>
      </section>
      )}

      {/* ─── Legend ─── */}
      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <h3 className="font-display text-sm font-bold text-text-primary">How to use this dashboard</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {/* Column 1 */}
          <div className="space-y-2">
            <p className="text-sm leading-6 text-text-secondary">
              <strong className="text-text-primary">Fibonacci levels</strong> measure how far an asset has fallen from its all-time high.
              The deeper the retracement, the better the potential entry for long-term accumulation.
            </p>
            <p className="text-sm leading-6 text-text-secondary">
              <strong className="text-text-primary">Long-term supports</strong> on each card — weekly EMA 50/200 and the 5-year
              volume-profile POC — show the next big support below the price and how far away it is.
              Support prices are <span className="font-semibold text-accent-green">green</span>, resistance prices are{" "}
              <span className="font-semibold text-accent-red">red</span>. The closest support is marked{" "}
              <span className="font-semibold text-accent-blue">ใกล้สุด</span> — use the Nearest Support sort to bring
              the assets sitting closest to support to the top. Weekly RSI ≤ 30 is flagged Oversold.
            </p>
            <p className="text-sm leading-6 text-text-secondary">
              <strong className="text-text-primary">Quick scan</strong> — Top Picks lists the 5 assets closest to support.
              Cards show only the essentials (nearest support + DCA verdict); tap รายละเอียด for the full
              EMA / POC / RSI rows, or switch to ตาราง to scan all 29 assets in one sortable table.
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
                  <span className="font-mono text-xs text-text-primary">{f.level}</span>
                  <span className="font-mono text-[11px] text-text-muted">{f.desc}</span>
                </div>
              ))}
            </div>

            <p className="mt-4 text-sm leading-6 text-text-secondary border-t border-bg-border/30 pt-3">
              <strong className="text-text-primary">Weekly EMA Trend</strong> indicates whether the current price is above or below the weekly moving averages:
            </p>
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-bg-border bg-bg-base px-2.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-accent-green" />
                <span className="font-mono text-xs text-accent-green font-semibold">Green ▲</span>
                <span className="font-mono text-[11px] text-text-secondary">Price &ge; Weekly EMA (Bullish)</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-bg-border bg-bg-base px-2.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-accent-red" />
                <span className="font-mono text-xs text-accent-red font-semibold">Red ▼</span>
                <span className="font-mono text-[11px] text-text-secondary">Price &lt; Weekly EMA (Bearish)</span>
              </div>
            </div>

            <p className="mt-3 text-sm leading-6 text-text-secondary">
              <strong className="text-text-primary">Weekly RSI (14)</strong> measures macro market momentum & psychology:
            </p>
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-bg-border bg-bg-base px-2.5 py-1.5">
                <span className="font-mono text-xs text-accent-green font-bold">&le; 40</span>
                <span className="font-mono text-[11px] text-text-secondary">Oversold (Extreme fear - Prime DCA)</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-bg-border bg-bg-base px-2.5 py-1.5">
                <span className="font-mono text-xs text-accent-red font-bold">&ge; 70</span>
                <span className="font-mono text-[11px] text-text-secondary">Overbought (Extreme greed - High risk)</span>
              </div>
            </div>
          </div>

          {/* Column 2 */}
          <div className="space-y-4">
            <div className="rounded-xl border border-bg-border bg-bg-base p-4 space-y-2">
              <div className="font-mono text-xs uppercase tracking-widest text-text-muted">Suggested Strategy</div>
              <ul className="space-y-1.5 text-sm leading-6 text-text-secondary">
                <li>• <strong className="text-accent-green">DCA Start</strong> (38.2–50%): Begin accumulating small positions</li>
                <li>• <strong className="text-accent-purple">DCA Heavy</strong> (50–61.8%): Increase position size</li>
                <li>• <strong className="text-accent-red">Accumulate</strong> (61.8%+): Max allocation — these are rare events</li>
                <li>• Portfolio: 60% sectors + 20% crypto + 20% gold as core</li>
              </ul>
            </div>

            <div className="rounded-xl border border-bg-border bg-bg-base p-4 space-y-2">
              <div className="font-mono text-xs uppercase tracking-widest text-text-muted">DCA Action Multiplier</div>
              <ul className="space-y-1 text-xs leading-6 text-text-secondary">
                <li>• <strong className="text-accent-green">1.7x - 2.0x</strong>: Max Accumulate (Deep Value, High Margin of Safety)</li>
                <li>• <strong className="text-accent-blue">1.2x - 1.6x</strong>: Accumulate (Good discount, attractive entry)</li>
                <li>• <strong className="text-text-primary">0.9x - 1.1x</strong>: Normal DCA (Standard macro buying)</li>
                <li>• <strong className="text-accent-red">0.5x - 0.8x</strong>: Scale Back (Overbought / Near high, hold cash)</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Detailed Thai Guide Section */}
        <div className="mt-6 border-t border-bg-border/30 pt-4 space-y-3">
          <h4 className="font-display text-sm font-bold text-text-primary">
            📖 คู่มือวิเคราะห์กลยุทธ์ DCA รายเดือนสำหรับการสะสมระยะยาว (10 ปี)
          </h4>
          <div className="grid gap-4 md:grid-cols-2 text-xs leading-6 text-text-secondary">
            <div className="space-y-2">
              <p>
                <strong className="text-text-primary">1. วิธีนำตัวคูณ DCA (Multiplier) ไปใช้แบ่งไม้ซื้อ:</strong>
                <br />
                ตัวคูณ DCA จะช่วยแก้ปัญหาด้านอารมณ์และคำนวณสัดส่วนการลงเงินในแต่ละเดือนให้โดยอัตโนมัติ สมมติว่ามีงบซื้อปกติเดือนละ 10,000 บาท:
                <br />
                • หากเจอตัวคูณ <span className="text-accent-red font-semibold">0.5x</span> &rarr; ซื้อเพียง 5,000 บาท (เก็บเงินสดเหลือ 5,000 บาท)
                <br />
                • หากเจอตัวคูณ <span className="text-text-primary font-semibold">1.0x</span> &rarr; ซื้อตามงบปกติ 10,000 บาท
                <br />
                • หากเจอตัวคูณ <span className="text-accent-blue font-semibold">1.5x</span> &rarr; ซื้อเพิ่มเป็น 15,000 บาท
                <br />
                • หากเจอตัวคูณ <span className="text-accent-green font-semibold">2.0x</span> &rarr; ช้อนซื้อสูงสุด 20,000 บาท (นำเงินสดที่เก็บสะสมไว้มาสมทบ)
              </p>
              <p>
                <strong className="text-text-primary">2. การอ่านค่าเทรนด์ผ่าน Weekly EMA 50 / 200:</strong>
                <br />
                • ราคาอยู่เหนือเส้น EMA ทั้งสอง: อยู่ในแนวโน้มขาขึ้นระยะยาว (Bullish) ปลอดภัย
                <br />
                • ราคาอยู่ต่ำกว่า <span className="text-accent-red font-semibold">W.EMA 200</span>: เป็นโอกาสที่หาได้ยากมากในรอบหลายปี (เช่น วิกฤต Covid หรือตลาดหมีรุนแรง) เหมาะแก่การสะสมน้ำหนักสูงสุดเพื่อถือยาว 10 ปี
                <br />
                • <strong className="text-accent-green">Weekly Golden Cross</strong> (EMA 50 &ge; 200): เทรนด์ใหญ่เปลี่ยนเป็นขาขึ้นยาวนานหลายปี
              </p>
            </div>
            <div className="space-y-2">
              <p>
                <strong className="text-text-primary">3. การวิเคราะห์รอบจิตวิทยาด้วย Weekly RSI:</strong>
                <br />
                การดู RSI รายวันจะเกิดสัญญาณหลอกมากเกินไป แต่ <strong className="text-text-primary">Weekly RSI</strong> จะสะท้อนภาพใหญ่ของปี:
                <br />
                • <span className="text-accent-green font-semibold">Weekly RSI &le; 40</span>: ตลาดอยู่ในสภาวะกลัวรุนแรง (Oversold) ในอดีตมักเป็นโซนก้นบึ้งของราคาระดับปี
                <br />
                • <span className="text-accent-red font-semibold">Weekly RSI &ge; 70</span>: ตลาดอยู่ในสภาวะโลภจัด (Overbought) มีความเสี่ยงในการย่อตัวรุนแรงสูง ควรลดแรงซื้อลง
              </p>
              <p>
                <strong className="text-text-primary">4. ประโยชน์สูงสุดของ Fibonacci Retracement:</strong>
                <br />
                คำนวณจากยอดดอยสูงสุดประวัติศาสตร์ (ATH) ช่วยเตือนไม่ให้เราไล่ราคาเมื่อตลาดทำจุดสูงสุดใหม่ และช่วยยืนยันระดับความคุ้มค่าเมื่อสินทรัพย์ปรับฐานลงมาลึก
              </p>
              <p>
                <strong className="text-text-primary">5. จุดสัญญาณตรวจสอบเงื่อนไขสะสม (Indicators Dots):</strong>
                <br />
                แสดงไฟสัญญาณ เขียว 🟢 (ผ่านเงื่อนไขน่าช้อนซื้อ) / แดง 🔴 (ไม่ผ่านเงื่อนไข):
                <br />
                • <strong className="text-text-primary">FIB</strong>: เขียวเมื่อราคาย่อตัวจาก ATH &ge; 38.2% (เข้าสู่โซนสะสม)
                <br />
                • <strong className="text-text-primary">CROSS</strong>: เขียวเมื่อเป็นขาขึ้นรอบใหญ่ (Weekly Golden Cross)
                <br />
                • <strong className="text-text-primary">RSI</strong>: เขียวเมื่อ Weekly RSI &le; 45 (สภาวะแรงขายมากเกินไป/เป็นจุดซื้อสวนที่คุ้มค่า)
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-bg-border/30 pt-3 text-[10px] text-text-muted">
          <span>Crypto via <span className="text-accent-green">Yahoo Finance</span> · ~60s refresh</span>
          <span>ETF prices via <span className="text-accent-blue">Yahoo Finance</span></span>
          <span>Weekly Sparkline & Historical Data via <span className="text-accent-blue">Yahoo Finance (5 Years)</span></span>
          <span>ATH is <span className="text-accent-amber">reference data</span></span>
          <span>Not financial advice · Optimized for 10-Year Accumulation</span>
        </div>
      </section>
    </div>
  )
}

