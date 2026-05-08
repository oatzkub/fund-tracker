"use client"
import { useEffect, useState, useCallback } from "react"
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, CartesianGrid
} from "recharts"
import { fmtPct, fmt } from "@/lib/utils"

interface SectorData {
  categoryId: string
  categoryNameEN: string
  icon: string
  monthlyReturns: { yearMonth: string; returnPct: number }[]
}

interface BacktestResult {
  month: string
  topSector: string
  invested: number
  portfolioValue: number
  returnPct: number
  action: string
  sectorReturn: number
}

function runBacktest(
  sectors: SectorData[],
  monthlyAmount: number,
  trailingStop: number,
  months: number
): BacktestResult[] {
  const allMonths = new Set<string>()
  for (const s of sectors) s.monthlyReturns.forEach(r => allMonths.add(r.yearMonth))
  const sortedMonths = Array.from(allMonths).sort().slice(-months)

  let totalInvested = 0
  let portfolioValue = 0
  let currentSector = ""
  let localHigh = 0
  let stopped = false
  const results: BacktestResult[] = []

  for (const month of sortedMonths) {
    const ranking = sectors
      .map(s => ({ id: s.categoryId, name: s.categoryNameEN, icon: s.icon,
        ret: s.monthlyReturns.find(r => r.yearMonth === month)?.returnPct ?? 0 }))
      .sort((a, b) => b.ret - a.ret)

    const topSector = ranking[0]?.name ?? ""
    const curRet = sectors.find(s => s.categoryId === currentSector)
      ?.monthlyReturns.find(r => r.yearMonth === month)?.returnPct ?? 0

    if (!stopped) portfolioValue *= (1 + curRet / 100)
    if (portfolioValue > localHigh) localHigh = portfolioValue

    const drawdown = localHigh > 0 ? ((portfolioValue - localHigh) / localHigh) * 100 : 0
    const stopHit = trailingStop > 0 && drawdown <= -trailingStop && portfolioValue > 0

    let action = "HOLD"
    if (stopHit) { action = "STOP"; stopped = true; currentSector = "" }
    else if (ranking[0]?.id !== currentSector) {
      action = currentSector ? "SWITCH" : "BUY"
      currentSector = ranking[0]?.id ?? ""
      stopped = false
      localHigh = portfolioValue
    }

    totalInvested += monthlyAmount
    portfolioValue += monthlyAmount

    results.push({
      month,
      topSector,
      invested: totalInvested,
      portfolioValue: parseFloat(portfolioValue.toFixed(2)),
      returnPct: totalInvested > 0
        ? parseFloat(((portfolioValue - totalInvested) / totalInvested * 100).toFixed(2))
        : 0,
      action,
      sectorReturn: parseFloat(curRet.toFixed(2))
    })
  }
  return results
}

function calcSummary(r: BacktestResult[]) {
  if (!r.length) return null
  const last = r[r.length - 1]
  const years = r.length / 12
  const cagr = years > 0 ? (Math.pow(last.portfolioValue / Math.max(last.invested, 1), 1 / years) - 1) * 100 : 0
  let peak = 0, maxDD = 0
  for (const x of r) {
    if (x.portfolioValue > peak) peak = x.portfolioValue
    const dd = peak > 0 ? ((x.portfolioValue - peak) / peak) * 100 : 0
    if (dd < maxDD) maxDD = dd
  }
  const wins = r.filter(x => x.sectorReturn > 0).length
  return {
    totalInvested: last.invested,
    finalValue: last.portfolioValue,
    totalReturn: last.returnPct,
    cagr: parseFloat(cagr.toFixed(2)),
    maxDD: parseFloat(maxDD.toFixed(2)),
    winRate: parseFloat((wins / r.length * 100).toFixed(1)),
    months: r.length,
    switches: r.filter(x => x.action === "SWITCH" || x.action === "BUY").length
  }
}

export default function BacktestPage() {
  const [sectors, setSectors] = useState<SectorData[]>([])
  const [monthlyAmt, setMonthlyAmt] = useState(10000)
  const [trailingStop, setTrailingStop] = useState(0)
  const [lookback, setLookback] = useState(24)
  const [results, setResults] = useState<BacktestResult[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch("/api/funds?months=36")
      .then(r => r.json())
      .then(d => setSectors(d.sectors ?? []))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (sectors.length) {
      setResults(runBacktest(sectors, monthlyAmt, trailingStop, lookback))
    }
  }, [sectors, monthlyAmt, trailingStop, lookback])

  const summary = calcSummary(results)

  // Benchmark: simple DCA into EQ-US only
  const benchResults = sectors.length
    ? runBacktest(
        sectors.filter(s => s.categoryId === "EQ-US"),
        monthlyAmt, 0, lookback
      )
    : []
  const benchSummary = calcSummary(benchResults)

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="font-display text-3xl font-bold">DCA Backtest</h1>
        <p className="text-text-secondary text-sm mt-1">
          จำลองการซื้อ DCA ตาม sector ที่โตอยู่ แล้วขายตอน sector เปลี่ยน
        </p>
      </div>

      {/* Config */}
      <div className="bg-bg-card border border-bg-border rounded-xl p-5">
        <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">ตั้งค่า Strategy</div>
        <div className="grid grid-cols-3 gap-6">
          <div>
            <label className="text-xs text-text-secondary mb-2 block">DCA รายเดือน (THB)</label>
            <div className="flex gap-2 flex-wrap">
              {[5000, 10000, 20000, 50000].map(v => (
                <button key={v} onClick={() => setMonthlyAmt(v)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all ${
                    monthlyAmt === v
                      ? "bg-accent-green/10 border-accent-green/50 text-accent-green"
                      : "border-bg-border text-text-secondary hover:border-accent-green/30"
                  }`}>
                  ฿{(v/1000).toFixed(0)}K
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-text-secondary mb-2 block">Trailing Stop</label>
            <div className="flex gap-2 flex-wrap">
              {[0, 5, 10, 15].map(v => (
                <button key={v} onClick={() => setTrailingStop(v)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all ${
                    trailingStop === v
                      ? "bg-accent-amber/10 border-accent-amber/50 text-accent-amber"
                      : "border-bg-border text-text-secondary hover:border-accent-amber/30"
                  }`}>
                  {v === 0 ? "ปิด" : `-${v}%`}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-text-secondary mb-2 block">ระยะเวลา</label>
            <div className="flex gap-2 flex-wrap">
              {[12, 24, 36].map(v => (
                <button key={v} onClick={() => setLookback(v)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all ${
                    lookback === v
                      ? "bg-accent-blue/10 border-accent-blue/50 text-accent-blue"
                      : "border-bg-border text-text-secondary hover:border-accent-blue/30"
                  }`}>
                  {v}M
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40 text-text-muted">Calculating...</div>
      ) : summary ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "มูลค่าพอร์ต",   value: `฿${fmt(summary.finalValue, 0)}`,    sub: `ลงทุน ฿${fmt(summary.totalInvested, 0)}`, color: "text-text-primary" },
              { label: "Total Return",   value: fmtPct(summary.totalReturn),          sub: `CAGR ${fmtPct(summary.cagr)}/yr`,          color: summary.totalReturn >= 0 ? "text-accent-green" : "text-accent-red" },
              { label: "Max Drawdown",   value: fmtPct(summary.maxDD),               sub: `Win rate ${summary.winRate}%`,             color: "text-accent-red" },
              { label: "Sector Switches",value: String(summary.switches),             sub: `ใน ${summary.months} เดือน`,              color: "text-accent-amber" },
            ].map(card => (
              <div key={card.label} className="bg-bg-card border border-bg-border rounded-xl p-4">
                <div className="text-xs text-text-muted mb-1">{card.label}</div>
                <div className={`text-xl font-mono font-bold ${card.color}`}>{card.value}</div>
                <div className="text-xs text-text-secondary mt-1">{card.sub}</div>
              </div>
            ))}
          </div>

          {/* vs Benchmark */}
          {benchSummary && (
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="bg-bg-card border border-accent-green/30 rounded-xl p-4">
                <div className="text-accent-green font-mono uppercase tracking-wider mb-2">Strategy (Sector Rotation)</div>
                <div className="text-2xl font-mono font-bold">{fmtPct(summary.totalReturn)}</div>
                <div className="text-text-secondary mt-1">CAGR: {fmtPct(summary.cagr)}/yr • MaxDD: {fmtPct(summary.maxDD)}</div>
              </div>
              <div className="bg-bg-card border border-bg-border rounded-xl p-4">
                <div className="text-text-muted font-mono uppercase tracking-wider mb-2">Benchmark (DCA US Equity only)</div>
                <div className="text-2xl font-mono font-bold text-text-secondary">{fmtPct(benchSummary.totalReturn)}</div>
                <div className="text-text-secondary mt-1">CAGR: {fmtPct(benchSummary.cagr)}/yr • MaxDD: {fmtPct(benchSummary.maxDD)}</div>
              </div>
            </div>
          )}

          {/* Portfolio value chart */}
          <div className="bg-bg-card border border-bg-border rounded-xl p-5">
            <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">Portfolio Growth</div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={results} margin={{ left: 0 }}>
                <defs>
                  <linearGradient id="portGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00e5a0" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00e5a0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                <XAxis dataKey="month" tick={{ fill: "#555566", fontSize: 9 }} tickFormatter={v => v.slice(2)} />
                <YAxis tickFormatter={v => `฿${(v/1000).toFixed(0)}K`} tick={{ fill: "#555566", fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                  formatter={(v: number, name: string) => [
                    name === "portfolioValue" ? `฿${fmt(v, 0)}` : `฿${fmt(v, 0)}`,
                    name === "portfolioValue" ? "Portfolio" : "Invested"
                  ]}
                />
                <Area type="monotone" dataKey="invested" stroke="#555566" fill="none" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="portfolioValue" stroke="#00e5a0" fill="url(#portGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Trade log */}
          <div className="bg-bg-card border border-bg-border rounded-xl p-5">
            <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">Trade Log</div>
            <div className="overflow-auto max-h-64">
              <table className="text-xs w-full">
                <thead className="sticky top-0 bg-bg-card">
                  <tr>
                    {["Month", "Action", "Sector", "Sector Ret", "Portfolio", "Total Ret"].map(h => (
                      <th key={h} className="text-left text-text-muted pb-2 pr-4 font-mono">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.filter(r => r.action !== "HOLD").map((r, i) => (
                    <tr key={i} className="border-t border-bg-border/30">
                      <td className="py-1.5 pr-4 font-mono text-text-secondary">{r.month}</td>
                      <td className="pr-4">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          r.action === "BUY" || r.action === "SWITCH" ? "bg-accent-green/10 text-accent-green"
                          : r.action === "STOP" ? "bg-accent-red/10 text-accent-red"
                          : "bg-bg-hover text-text-secondary"
                        }`}>{r.action}</span>
                      </td>
                      <td className="pr-4 text-text-primary">{r.topSector}</td>
                      <td className={`pr-4 font-mono ${r.sectorReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                        {fmtPct(r.sectorReturn)}
                      </td>
                      <td className="pr-4 font-mono text-text-primary">฿{fmt(r.portfolioValue, 0)}</td>
                      <td className={`font-mono ${r.returnPct >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                        {fmtPct(r.returnPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
