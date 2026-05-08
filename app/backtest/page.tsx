"use client"

import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { runDCABacktest, type DCAResult } from "@/lib/sec-api"
import { fmt, fmtPct } from "@/lib/utils"

interface SectorData {
  categoryId: string
  categoryNameEN: string
  icon: string
  monthlyReturns: { yearMonth: string; returnPct: number }[]
}

interface ApiResponse {
  sectors: SectorData[]
}

function trimSectorReturns(sectors: SectorData[], months: number) {
  return Object.fromEntries(
    sectors.map((sector) => [sector.categoryId, sector.monthlyReturns.slice(-months)]),
  )
}

function getBenchmarkResults(sectors: SectorData[], monthlyAmount: number, months: number): DCAResult[] {
  const us = sectors.find((sector) => sector.categoryId === "EQ-US")
  if (!us) return []

  const results = runDCABacktest(
    { [us.categoryId]: us.monthlyReturns.slice(-months) },
    { monthlyAmount, trailingStopPct: 0, leadMonths: 0 },
  ).results
  return results
}

export default function BacktestPage() {
  const [sectors, setSectors] = useState<SectorData[]>([])
  const [monthlyAmount, setMonthlyAmount] = useState(10_000)
  const [trailingStopPct, setTrailingStopPct] = useState(0)
  const [months, setMonths] = useState(24)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)

    fetch("/api/funds?months=36")
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status})`)
        return response.json()
      })
      .then((payload: ApiResponse) => {
        if (!alive) return
        setSectors(payload.sectors ?? [])
      })
      .catch((err: Error) => {
        if (!alive) return
        setError(err.message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  const backtest = useMemo(() => {
    if (!sectors.length) return null
    return runDCABacktest(trimSectorReturns(sectors, months), { monthlyAmount, trailingStopPct, leadMonths: 0 })
  }, [sectors, monthlyAmount, trailingStopPct, months])

  const results = backtest?.results ?? []
  const benchmark = useMemo(() => getBenchmarkResults(sectors, monthlyAmount, months), [sectors, monthlyAmount, months])

  const summary = useMemo(() => {
    if (!results.length) return null

    const last = results[results.length - 1]
    let peak = 0
    let maxDrawdown = 0
    for (const point of results) {
      if (point.portfolioValue > peak) peak = point.portfolioValue
      const drawdown = peak > 0 ? ((point.portfolioValue - peak) / peak) * 100 : 0
      if (drawdown < maxDrawdown) maxDrawdown = drawdown
    }

    return {
      totalInvested: last.invested,
      finalValue: last.portfolioValue,
      totalReturn: last.returnPct,
      cagr: backtest?.cagr ?? 0,
      maxDrawdown,
      winRate: backtest ? (backtest.winMonths / backtest.totalMonths) * 100 : 0,
      switches: results.filter((row) => row.action === "BUY" || row.action === "SELL" || row.action === "STOP").length,
    }
  }, [backtest, results])

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-text-primary">DCA Backtest</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Simulate a sector-following DCA strategy and compare it with a simple benchmark.
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-accent-red/30 bg-accent-red/10 p-5 text-sm text-accent-red">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
        <div className="mb-4 text-xs font-mono uppercase tracking-wider text-text-muted">Strategy setup</div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div>
            <label className="mb-2 block text-xs text-text-secondary">Monthly DCA amount</label>
            <div className="flex flex-wrap gap-2">
              {[5000, 10000, 20000, 50000].map((value) => (
                <button
                  key={value}
                  onClick={() => setMonthlyAmount(value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-all ${
                    monthlyAmount === value
                      ? "border-accent-green/50 bg-accent-green/10 text-accent-green"
                      : "border-bg-border text-text-secondary hover:border-accent-green/30"
                  }`}
                >
                  {fmt(value, 0)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-text-secondary">Trailing stop</label>
            <div className="flex flex-wrap gap-2">
              {[0, 5, 10, 15].map((value) => (
                <button
                  key={value}
                  onClick={() => setTrailingStopPct(value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-all ${
                    trailingStopPct === value
                      ? "border-accent-amber/50 bg-accent-amber/10 text-accent-amber"
                      : "border-bg-border text-text-secondary hover:border-accent-amber/30"
                  }`}
                >
                  {value === 0 ? "Off" : `-${value}%`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-text-secondary">View length</label>
            <div className="flex flex-wrap gap-2">
              {[12, 24, 36].map((value) => (
                <button
                  key={value}
                  onClick={() => setMonths(value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-all ${
                    months === value
                      ? "border-accent-blue/50 bg-accent-blue/10 text-accent-blue"
                      : "border-bg-border text-text-secondary hover:border-accent-blue/30"
                  }`}
                >
                  {value}M
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center text-text-muted">Calculating backtest...</div>
      ) : !summary ? null : (
        <>
          <div className="grid gap-3 md:grid-cols-4">
            {[
              { label: "Final value", value: fmt(summary.finalValue, 0), sub: `Invested ${fmt(summary.totalInvested, 0)}`, color: "text-text-primary" },
              { label: "Total return", value: fmtPct(summary.totalReturn), sub: `CAGR ${fmtPct(summary.cagr)}/yr`, color: summary.totalReturn >= 0 ? "text-accent-green" : "text-accent-red" },
              { label: "Max drawdown", value: fmtPct(summary.maxDrawdown), sub: `Win rate ${summary.winRate.toFixed(1)}%`, color: "text-accent-red" },
              { label: "Switches", value: String(summary.switches), sub: `${months} months`, color: "text-accent-amber" },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-bg-border bg-bg-card p-4">
                <div className="text-xs text-text-muted">{card.label}</div>
                <div className={`mt-1 text-xl font-mono font-bold ${card.color}`}>{card.value}</div>
                <div className="mt-1 text-xs text-text-secondary">{card.sub}</div>
              </div>
            ))}
          </div>

          {benchmark.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 text-xs">
              <div className="rounded-2xl border border-accent-green/30 bg-bg-card p-4">
                <div className="mb-2 font-mono uppercase tracking-wider text-accent-green">Strategy</div>
                <div className="text-2xl font-mono font-bold">{fmtPct(summary.totalReturn)}</div>
                <div className="mt-1 text-text-secondary">CAGR: {fmtPct(summary.cagr)}/yr</div>
              </div>
              <div className="rounded-2xl border border-bg-border bg-bg-card p-4">
                <div className="mb-2 font-mono uppercase tracking-wider text-text-muted">Benchmark</div>
                <div className="text-2xl font-mono font-bold text-text-secondary">
                  {benchmark.length > 0 ? fmtPct(benchmark[benchmark.length - 1].returnPct) : "0.00%"}
                </div>
                <div className="mt-1 text-text-secondary">Simple DCA into US Equity</div>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Portfolio growth</div>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={results} margin={{ left: 0 }}>
                <defs>
                  <linearGradient id="portfolioFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00e5a0" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00e5a0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                <XAxis dataKey="month" tick={{ fill: "#555566", fontSize: 9 }} tickFormatter={(value) => value.slice(2)} />
                <YAxis tick={{ fill: "#555566", fontSize: 10 }} tickFormatter={(value) => `THB ${Math.round(value / 1000)}K`} />
                <Tooltip
                  contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                  formatter={(value: number, name: string) => [fmt(value, 0), name === "portfolioValue" ? "Portfolio" : "Invested"]}
                />
                <Area type="monotone" dataKey="invested" stroke="#555566" fill="none" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="portfolioValue" stroke="#00e5a0" fill="url(#portfolioFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl border border-bg-border bg-bg-card p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Trade log</div>
            <div className="mt-4 max-h-64 overflow-auto">
              <table className="min-w-full text-xs">
                <thead className="sticky top-0 bg-bg-card">
                  <tr>
                    {["Month", "Action", "Sector", "Sector Ret", "Portfolio", "Total Ret"].map((header) => (
                      <th key={header} className="pb-2 pr-4 text-left font-mono text-text-muted">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results
                    .filter((row) => row.action !== "HOLD")
                    .map((row) => (
                      <tr key={`${row.month}-${row.action}`} className="border-t border-bg-border/30">
                        <td className="py-1.5 pr-4 font-mono text-text-secondary">{row.month}</td>
                        <td className="pr-4">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              row.action === "BUY"
                                ? "bg-accent-green/10 text-accent-green"
                                : row.action === "SELL" || row.action === "STOP"
                                  ? "bg-accent-red/10 text-accent-red"
                                  : "bg-bg-hover text-text-secondary"
                            }`}
                          >
                            {row.action}
                          </span>
                        </td>
                        <td className="pr-4 text-text-primary">{row.topSector}</td>
                        <td className={`pr-4 font-mono ${row.sectorReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                          {fmtPct(row.sectorReturn)}
                        </td>
                        <td className="pr-4 font-mono text-text-primary">{fmt(row.portfolioValue, 0)}</td>
                        <td className={`font-mono ${row.returnPct >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                          {fmtPct(row.returnPct)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
