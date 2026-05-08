"use client"

import { useMemo, useState } from "react"
import {
  GLOBAL_SECTORS,
  ROTATION_CYCLES,
  validateGlobalSectors,
  type GlobalSectorItem,
  type SectorRole,
} from "@/lib/dashboard-data"

validateGlobalSectors()

type SortKey = "rotationScore" | "expenseRatio" | "ticker" | "sector"
type FilterKey = "all" | SectorRole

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

function styleBadge(style: GlobalSectorItem["style"]) {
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

export default function SectorsPage() {
  const [filter, setFilter] = useState<FilterKey>("all")
  const [sortKey, setSortKey] = useState<SortKey>("rotationScore")
  const [search, setSearch] = useState("")

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const items = GLOBAL_SECTORS.filter((item) => {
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
  }, [filter, search, sortKey])

  const topThree = useMemo(() => [...GLOBAL_SECTORS].sort((a, b) => b.rotationScore - a.rotationScore).slice(0, 3), [])
  const defensiveCount = GLOBAL_SECTORS.filter((item) => item.role === "defensive").length
  const avgExpense = (GLOBAL_SECTORS.reduce((sum, item) => sum + expenseToNumber(item.expenseRatio), 0) / GLOBAL_SECTORS.length).toFixed(2)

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
          { label: "Top rotation", value: topThree[0]?.ticker ?? "-", sub: topThree[0]?.etf ?? "No data" },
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
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, index) => (
                <tr key={item.ticker} className="border-b border-bg-border/70 last:border-0">
                  <td className="px-4 py-4">
                    <div className="font-medium text-text-primary">
                      #{index + 1} {item.sector}
                    </div>
                    <div className="text-xs text-text-muted">Rotation score {item.rotationScore}</div>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-bg-border bg-bg-card p-5 lg:col-span-2">
          <div className="text-xs font-mono uppercase tracking-wider text-text-muted">
            Rotation signals, sorting, and follow-on notes
          </div>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            This page is now a global ETF reference only. Ranking is replaced by a reusable rotation score,
            so you can sort and compare sectors without mixing in Thai fund proxies.
          </p>

          <div className="mt-5 space-y-4">
            {ROTATION_CYCLES.map((cycle) => (
              <div key={cycle.lead} className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
                <div className="text-sm font-semibold text-text-primary">
                  {cycle.lead} leads -&gt; {cycle.follow}
                </div>
                <p className="mt-2 text-sm leading-6 text-text-secondary">{cycle.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
          <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Top 3 global picks</div>
          <div className="mt-4 space-y-3">
            {topThree.map((item, index) => (
              <div key={item.ticker} className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-widest text-text-muted">#{index + 1}</div>
                    <div className="mt-1 font-semibold text-text-primary">{item.sector}</div>
                  </div>
                  <div className="font-mono text-lg font-bold text-accent-green">{item.ticker}</div>
                </div>
                <div className="mt-2 text-sm text-text-secondary">{item.etf}</div>
                <div className="mt-2 text-xs text-text-muted">Score {item.rotationScore} | {item.expenseRatio}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-accent-green/20 bg-accent-green/10 p-4 text-sm text-text-primary">
            Validation is built in: the page will fail fast if a non-global or Thai fund reference is added back.
          </div>
        </div>
      </section>
    </div>
  )
}
