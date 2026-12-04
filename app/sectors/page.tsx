"use client"

import { useEffect, useMemo, useState } from "react"
import { validateGlobalSectors, type GlobalSectorItem, type SectorRole, type SectorStyle } from "@/lib/dashboard-data"
import { progressPercent } from "@/lib/rotation-logic"

validateGlobalSectors()

type SortKey = "rotationScore" | "expenseRatio" | "ticker" | "sector"
type FilterKey = "all" | SectorRole

type ScoreSector = GlobalSectorItem & {
  rawScore: number
  rotationScore: number
  leadMonths: number
  countdownMonths: number
  source: "alphavantage" | "yahoo" | "fallback"
  historyPoints: number
}

type TimelineSector = {
  month: string
  sector: string
  ticker: string
  role: SectorRole
  returnPct: number
}

type SectorScorePayload = {
  sectors: ScoreSector[]
  source: "alphavantage" | "yahoo" | "fallback"
  authSource: "temporary" | "env" | "yahoo" | "fallback"
  range: "6m" | "1y" | "2y"
  lookbackWeeks: number
  timeline: TimelineSector[]
  updatedAt: string
  note: string
}

const ROLE_LABELS: Record<SectorRole, string> = {
  leader: "Leader",
  follower: "Follower",
  defensive: "Defensive",
}

const SORT_LABELS: Record<SortKey, string> = {
  rotationScore: "Rotation strength",
  expenseRatio: "Expense ratio",
  ticker: "Ticker",
  sector: "Sector name",
}

function expenseToNumber(value: string) {
  return Number.parseFloat(value.replace("%", ""))
}

function styleBadge(style: SectorStyle) {
  switch (style) {
    case "growth":
      return "border-accent-blue/30 bg-accent-blue/10 text-accent-blue"
    case "cyclical":
      return "border-accent-amber/30 bg-accent-amber/10 text-accent-amber"
    case "defensive":
      return "border-accent-green/30 bg-accent-green/10 text-accent-green"
    case "income":
      return "border-accent-red/30 bg-accent-red/10 text-accent-red"
  }
}

function monthLabelFromKey(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })
}

function yearLabelFromKey(month: string) {
  return new Date(`${month}-01T00:00:00Z`).getUTCFullYear()
}

export default function SectorsPage() {
  const [range, setRange] = useState<"6m" | "1y" | "2y">("1y")
  const [filter, setFilter] = useState<FilterKey>("all")
  const [sortKey, setSortKey] = useState<SortKey>("rotationScore")
  const [search, setSearch] = useState("")
  const [alphaKey, setAlphaKey] = useState("")
  const [showAlphaKey, setShowAlphaKey] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)
  const [data, setData] = useState<SectorScorePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    const currentKey = alphaKey.trim()
    const headers = currentKey ? { "x-alphavantage-api-key": currentKey } : undefined

    fetch(`/api/sector-scores?range=${range}`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status})`)
        return response.json()
      })
      .then((payload: SectorScorePayload) => {
        if (!alive) return
        setData(payload)
        setSelectedTicker((current) => current ?? payload.sectors[0]?.ticker ?? null)
      })
      .catch((err: Error) => {
        if (!alive) return
        setError(err.message)
      })
      .finally(() => {
        if (alive) setLoading(false)
        if (alive && currentKey) setAlphaKey("")
      })

    return () => {
      alive = false
    }
  }, [range, refreshTick])

  const loadWithKey = () => {
    setRefreshTick((current) => current + 1)
  }

  const sortedAll = useMemo(() => {
    return [...(data?.sectors ?? [])].sort((a, b) => b.rotationScore - a.rotationScore)
  }, [data])

  const leader = sortedAll[0]
  const leaderLeadMonths = leader?.leadMonths ?? 0
  const leaderProgress = leaderLeadMonths > 0 ? Math.max(1, leaderLeadMonths - 1) : 0
  const remainingLeadMonths = leaderLeadMonths > 0 ? Math.max(0, leaderLeadMonths - leaderProgress) : 0
  const nextTwo = sortedAll.slice(1, 3)
  const selected = useMemo(() => {
    return (data?.sectors ?? []).find((item) => item.ticker === selectedTicker) ?? leader ?? null
  }, [data, leader, selectedTicker])

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const items = (data?.sectors ?? []).filter((item) => {
      const roleOk = filter === "all" || item.role === filter
      const searchOk =
        needle.length === 0 ||
        item.sector.toLowerCase().includes(needle) ||
        item.etf.toLowerCase().includes(needle) ||
        item.ticker.toLowerCase().includes(needle) ||
        item.highlight.toLowerCase().includes(needle)
      return roleOk && searchOk
    })

    return [...items].sort((a, b) => {
      if (sortKey === "expenseRatio") return expenseToNumber(a.expenseRatio) - expenseToNumber(b.expenseRatio)
      if (sortKey === "ticker") return a.ticker.localeCompare(b.ticker)
      if (sortKey === "sector") return a.sector.localeCompare(b.sector)
      return b.rotationScore - a.rotationScore
    })
  }, [data, filter, search, sortKey])

  const avgExpense = useMemo(() => {
    const sectors = data?.sectors ?? []
    if (!sectors.length) return "0.00"
    return (sectors.reduce((sum, item) => sum + expenseToNumber(item.expenseRatio), 0) / sectors.length).toFixed(2)
  }, [data])
  const defensiveCount = useMemo(() => (data?.sectors ?? []).filter((item) => item.role === "defensive").length, [data])
  const movers = useMemo(() => {
    const sectors = data?.sectors ?? []
    return {
      top: [...sectors].sort((a, b) => b.rotationScore - a.rotationScore).slice(0, 3),
      bottom: [...sectors].sort((a, b) => a.rotationScore - b.rotationScore).slice(0, 3),
    }
  }, [data])

  const requestSourceLabel = useMemo(() => {
    if (!data?.authSource) return "Waiting for data"
    if (data.authSource === "temporary") return "Used one-time request key"
    if (data.authSource === "env") return "Used `.env.local` key"
    if (data.authSource === "yahoo") return "Yahoo Finance weekly data (no key needed)"
    return "Using deterministic fallback"
  }, [data])

  const requestSourceTone = useMemo(() => {
    if (!data?.authSource) return "border-bg-border bg-bg-base text-text-muted"
    if (data.authSource === "fallback") return "border-accent-amber/20 bg-accent-amber/10 text-text-primary"
    return "border-accent-green/20 bg-accent-green/10 text-text-primary"
  }, [data])

  const timelineRows = useMemo(() => {
    const months = data?.timeline ?? []
    const rows: Array<{ label: string; items: TimelineSector[] }> = []

    for (let index = 0; index < months.length; index += 12) {
      const items = months.slice(index, index + 12)
      if (!items.length) continue

      const first = items[0]
      const last = items[items.length - 1]
      rows.push({
        label: `${monthLabelFromKey(first.month)} ${yearLabelFromKey(first.month)} - ${monthLabelFromKey(last.month)} ${yearLabelFromKey(last.month)}`,
        items,
      })
    }

    return rows
  }, [data])

  function roleTone(role: SectorRole) {
    if (role === "leader") return "border-accent-green/30 bg-accent-green/10 text-accent-green"
    if (role === "follower") return "border-accent-amber/30 bg-accent-amber/10 text-accent-amber"
    return "border-accent-blue/30 bg-accent-blue/10 text-accent-blue"
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-text-primary">Sector Rotation</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Global ETFs for each Morningstar-style sector only.
          </p>
        </div>
        <div className="rounded-full border border-bg-border bg-bg-card px-3 py-1 font-mono text-[11px] uppercase tracking-[0.25em] text-text-muted">
          Morningstar sector map
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Leader", value: leader?.ticker ?? "-", sub: leader?.etf ?? "No data" },
          { label: "Avg expense", value: `${avgExpense}%`, sub: "Across global sector ETFs" },
          { label: "Defensive buckets", value: String(defensiveCount), sub: "Healthcare, staples, utilities, REIT" },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-bg-border bg-bg-card p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">{card.label}</div>
            <div className="mt-2 font-display text-2xl font-bold text-text-primary">{card.value}</div>
            <div className="mt-1 text-sm text-text-secondary">{card.sub}</div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Comparison window</div>
            <p className="mt-2 text-sm text-text-secondary">
              Switch the historical lookback to compare how the ranking changes across different timeframes.
            </p>
          </div>
          <div className="flex gap-2">
            {(["6m", "1y", "2y"] as const).map((item) => (
              <button
                key={item}
                onClick={() => setRange(item)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition-all ${
                  range === item
                    ? "border-accent-green/50 bg-accent-green/10 text-accent-green"
                    : "border-bg-border text-text-secondary hover:border-accent-green/30"
                }`}
              >
                {item}
                </button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <label className="block">
            <span className="text-xs font-mono uppercase tracking-wider text-text-muted">
              One-time Alpha Vantage API key
            </span>
            <div className="mt-2 flex gap-2">
              <div className="relative flex-1">
                <input
                  value={alphaKey}
                  onChange={(event) => setAlphaKey(event.target.value)}
                  type={showAlphaKey ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") loadWithKey()
                  }}
                  placeholder="Paste key for this request only"
                  className="w-full rounded-lg border border-bg-border bg-bg-base px-3 py-2 pr-16 text-sm text-text-primary outline-none placeholder:text-text-muted"
                />
                <button
                  type="button"
                  onClick={() => setShowAlphaKey((current) => !current)}
                  className="absolute right-1 top-1 rounded-md border border-bg-border bg-bg-card px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-text-muted transition-colors hover:border-accent-green/40 hover:text-text-primary"
                >
                  {showAlphaKey ? "Hide" : "Show"}
                </button>
              </div>
              <button
                type="button"
                onClick={loadWithKey}
                className="rounded-lg border border-accent-green/40 bg-accent-green/10 px-4 py-2 text-sm font-mono uppercase tracking-wider text-accent-green transition-colors hover:bg-accent-green/20"
              >
                Use key now
              </button>
            </div>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-text-muted">
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1">
            Key is sent only with the next request
          </span>
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1">
            It is cleared after the request completes
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-text-muted">
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1">Source: {data?.source ?? "..."}</span>
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1">As of: {data?.updatedAt ? new Date(data.updatedAt).toLocaleString("en-US") : "..."}</span>
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1">Weeks used: {data?.lookbackWeeks ?? "..."}</span>
          <span className={`rounded-full border px-2 py-1 ${requestSourceTone}`}>{requestSourceLabel}</span>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-bg-border bg-bg-card p-5 lg:col-span-2">
          <div className="text-xs font-mono uppercase tracking-wider text-text-muted">
            Current leader and expected lead duration
          </div>
          <div className="mt-4 rounded-2xl border border-bg-border bg-bg-base/70 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-widest text-text-muted">Current leader</div>
                <div className="mt-2 text-2xl font-display font-bold text-text-primary">
                  {leader?.sector ?? "Loading..."}
                </div>
                <div className="mt-1 text-sm text-text-secondary">
                  {leader ? `${leader.etf} (${leader.ticker})` : "Fetching historical ETF data..."}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs uppercase tracking-widest text-text-muted">Lead estimate</div>
                <div className="mt-2 font-display text-3xl font-bold text-accent-green">
                  {leaderLeadMonths > 0 ? `${leaderLeadMonths} mo` : "-"}
                </div>
                <div className="mt-1 text-xs text-text-muted">
                  {data?.source === "alphavantage" || data?.source === "yahoo"
                    ? "Computed from weekly history"
                    : "Fallback heuristic until live data is available"}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs text-text-muted">
                <span>Progress through leader phase</span>
                <span>
                  {leaderLeadMonths > 0 ? `${leaderProgress}/${leaderLeadMonths} months` : "-"}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-bg-card">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent-green to-accent-blue"
                  style={{ width: `${progressPercent(leaderProgress, leaderLeadMonths)}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-text-secondary">
                Estimated remaining lead time:{" "}
                <span className="font-mono text-text-primary">{remainingLeadMonths} month(s)</span>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {loading ? (
              <div className="rounded-2xl border border-bg-border bg-bg-base/70 p-4 text-sm text-text-muted">
                Loading sector scores...
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-accent-red/30 bg-accent-red/10 p-4 text-sm text-accent-red">
                {error}
              </div>
            ) : (
              data?.note ? (
                <div className="rounded-2xl border border-accent-amber/20 bg-accent-amber/10 p-4 text-sm text-text-primary">
                  {data.note}
                </div>
              ) : null
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
          <div className="text-xs font-mono uppercase tracking-wider text-text-muted">
            Next likely replacements
          </div>
          <div className="mt-4 space-y-3">
            {nextTwo.map((item) => (
              <div key={item.ticker} className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-widest text-text-muted">{ROLE_LABELS[item.role]}</div>
                    <div className="mt-1 font-semibold text-text-primary">{item.sector}</div>
                  </div>
                  <div className="font-mono text-lg font-bold text-accent-amber">
                    {item.countdownMonths} mo
                  </div>
                </div>
                <div className="mt-2 text-sm text-text-secondary">{item.etf}</div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg-card">
                  <div
                    className="h-full rounded-full bg-accent-amber"
                    style={{ width: `${progressPercent(leaderLeadMonths - item.countdownMonths, leaderLeadMonths)}%` }}
                  />
                </div>
                <div className="mt-2 text-xs text-text-muted">
                  Estimated takeover countdown
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-bg-border bg-bg-card p-5 lg:col-span-2">
          <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Top and bottom movers</div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-2 text-sm font-semibold text-text-primary">Top movers</div>
              <div className="space-y-2">
                {movers.top.map((item, index) => (
                  <button
                    key={item.ticker}
                    onClick={() => setSelectedTicker(item.ticker)}
                    className="flex w-full items-center justify-between rounded-xl border border-bg-border bg-bg-base/70 px-4 py-3 text-left transition-colors hover:bg-bg-hover"
                  >
                    <div>
                      <div className="text-xs uppercase tracking-widest text-text-muted">#{index + 1}</div>
                      <div className="mt-1 font-medium text-text-primary">{item.sector}</div>
                    </div>
                    <div className="font-mono text-accent-green">{item.rotationScore}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm font-semibold text-text-primary">Bottom movers</div>
              <div className="space-y-2">
                {movers.bottom.map((item, index) => (
                  <button
                    key={item.ticker}
                    onClick={() => setSelectedTicker(item.ticker)}
                    className="flex w-full items-center justify-between rounded-xl border border-bg-border bg-bg-base/70 px-4 py-3 text-left transition-colors hover:bg-bg-hover"
                  >
                    <div>
                      <div className="text-xs uppercase tracking-widest text-text-muted">#{index + 1}</div>
                      <div className="mt-1 font-medium text-text-primary">{item.sector}</div>
                    </div>
                    <div className="font-mono text-accent-red">{item.rotationScore}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
          <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Sector detail</div>
          {selected ? (
            <div className="mt-4 space-y-4">
              <div>
                <div className="text-xs uppercase tracking-widest text-text-muted">{ROLE_LABELS[selected.role]}</div>
                <div className="mt-1 text-2xl font-display font-bold text-text-primary">{selected.sector}</div>
                <div className="mt-1 text-sm text-text-secondary">{selected.etf} ({selected.ticker})</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-bg-base p-3">
                  <div className="text-xs text-text-muted">Rotation score</div>
                  <div className="mt-1 font-mono text-lg font-bold text-text-primary">{selected.rotationScore}</div>
                </div>
                <div className="rounded-xl bg-bg-base p-3">
                  <div className="text-xs text-text-muted">Lead months</div>
                  <div className="mt-1 font-mono text-lg font-bold text-text-primary">{selected.leadMonths}</div>
                </div>
              </div>
              <div className="rounded-xl border border-bg-border bg-bg-base/70 p-3">
                <div className="text-xs uppercase tracking-widest text-text-muted">Why it ranks here</div>
                <div className="mt-2 text-sm text-text-secondary">
                  {selected.highlight}
                </div>
              </div>
              <div className="rounded-xl border border-bg-border bg-bg-base/70 p-3">
                <div className="text-xs uppercase tracking-widest text-text-muted">Range view</div>
                <div className="mt-2 text-sm text-text-secondary">
                  Compared using {range.toUpperCase()} historical window with {selected.historyPoints} weekly points.
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">
              Global sector ETF watchlist
            </div>
            <p className="text-sm text-text-secondary">
              Global ETFs only. Each row includes a role badge, style badge, expense ratio, and a short focus note.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sector, ticker, or ETF"
              className="w-full rounded-lg border border-bg-border bg-bg-base px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-muted sm:w-72"
            />
            <select
              value={sortKey}
              onChange={(event) => setSortKey(event.target.value as SortKey)}
              className="rounded-lg border border-bg-border bg-bg-base px-3 py-2 text-sm text-text-primary outline-none"
            >
              {Object.entries(SORT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  Sort by {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(["all", "leader", "follower", "defensive"] as const).map((key) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-full border px-3 py-1 text-xs font-mono uppercase tracking-wider transition-all ${
                filter === key
                  ? "border-accent-green/50 bg-accent-green/10 text-accent-green"
                  : "border-bg-border text-text-secondary hover:border-accent-green/30"
              }`}
            >
              {key === "all" ? "All" : ROLE_LABELS[key]}
            </button>
          ))}
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-bg-border text-xs uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-4 py-3">Sector</th>
                <th className="px-4 py-3">ETF</th>
                <th className="px-4 py-3">Ticker</th>
                <th className="px-4 py-3">Expense Ratio</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Style</th>
                <th className="px-4 py-3">Focus</th>
                <th className="px-4 py-3">Strength</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, index) => (
                <tr key={item.ticker} className="border-b border-bg-border/70 last:border-0">
                  <td className="px-4 py-4">
                    <div className="font-medium text-text-primary">
                      #{index + 1} {item.sector}
                    </div>
                    <div className="text-xs text-text-muted">
                      Lead {item.leadMonths} mo | History {item.historyPoints} w
                    </div>
                  </td>
                  <td className="px-4 py-4 text-text-secondary">{item.etf}</td>
                  <td className="px-4 py-4 font-mono text-accent-blue">{item.ticker}</td>
                  <td className="px-4 py-4 font-mono text-accent-green">{item.expenseRatio}</td>
                  <td className="px-4 py-4">
                    <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-text-muted">
                      {ROLE_LABELS[item.role]}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={`rounded-full border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${styleBadge(item.style)}`}>
                      {item.style}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-text-secondary">{item.highlight}</td>
                  <td className="px-4 py-4">
                    <div className="w-36">
                      <div className="mb-1 flex items-center justify-between text-[10px] font-mono text-text-muted">
                        <span>{item.rotationScore}</span>
                        <span>100</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-bg-base">
                        <div
                          className={`h-full rounded-full ${
                            item.role === "leader"
                              ? "bg-accent-green"
                              : item.role === "follower"
                                ? "bg-accent-amber"
                                : "bg-accent-blue"
                          }`}
                          style={{ width: `${item.rotationScore}%` }}
                          title={`Rotation strength ${item.rotationScore}/100`}
                        />
                      </div>
                      <div className="mt-1 text-[10px] font-mono text-text-muted">
                        Raw {item.rawScore.toFixed(2)} | Source {item.source}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">
              12-month leader history
            </div>
            <p className="mt-2 text-sm text-text-secondary">
              Four years of horizontal month boxes. Each box shows the sector with the strongest trailing 12-month return at that point in time.
            </p>
          </div>
          <div className="text-xs text-text-muted">Each row spans 12 consecutive months across the last 4 years</div>
        </div>

        {timelineRows.length > 0 ? (
          <div className="mt-4 space-y-3 overflow-x-auto pb-1">
            <div className="min-w-[1120px] space-y-3">
              {timelineRows.map((row) => (
                <div key={row.label} className="grid grid-cols-[220px_repeat(12,minmax(0,1fr))] gap-2">
                  <div className="flex items-center rounded-xl border border-bg-border bg-bg-base px-3 py-3 text-xs font-mono uppercase tracking-wider text-text-muted">
                    {row.label}
                  </div>
                  {row.items.map((item) => {
                    return (
                      <div
                        key={`${row.label}-${item.month}`}
                        className={`rounded-xl border px-3 py-3 ${roleTone(item.role)}`}
                        title={`${monthLabelFromKey(item.month)} ${yearLabelFromKey(item.month)}: ${item.sector} led with ${item.returnPct.toFixed(1)}% trailing 12-month return`}
                      >
                        <div className="text-[10px] font-mono uppercase tracking-wider text-current/70">
                          {monthLabelFromKey(item.month)}
                        </div>
                        <div className="mt-1 text-sm font-semibold leading-tight text-text-primary">
                          {item.ticker}
                        </div>
                        <div className="mt-1 text-[11px] leading-tight text-text-secondary">
                          {item.sector}
                        </div>
                        <div className="mt-2 font-mono text-[11px] text-text-muted">
                          {item.returnPct.toFixed(1)}%
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-bg-border bg-bg-base/70 p-4 text-sm text-text-muted">
            Timeline appears after live historical data loads with an API key.
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-accent-green/20 bg-accent-green/10 p-5 text-sm text-text-primary">
        Historical score normalization uses weekly adjusted ETF data when an API key is available.
        You can paste a one-time key above for a single request, or keep `ALPHAVANTAGE_API_KEY` in `.env.local` as a fallback.
      </section>
    </div>
  )
}
