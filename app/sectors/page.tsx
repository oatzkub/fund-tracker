"use client"

import { useEffect, useMemo, useState } from "react"
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { fmtPct } from "@/lib/utils"

interface SectorData {
  categoryId: string
  categoryNameTH: string
  categoryNameEN: string
  color: string
  icon: string
  monthlyReturns: { yearMonth: string; returnPct: number }[]
  avgReturn: number
  winRate: number
  maxConsecMonths: number
  currentStreak: number
  lastMonthReturn: number
  rank: number
}

interface ApiResponse {
  sectors: SectorData[]
  correlations: { follower: string; correlation: number }[]
  months: number
  updatedAt: string
}

export default function SectorsPage() {
  const [data, setData] = useState<ApiResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [months, setMonths] = useState(24)
  const [selectedSector, setSelectedSector] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)

    fetch(`/api/funds?months=${months}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status})`)
        return response.json()
      })
      .then((payload: ApiResponse) => {
        if (!alive) return
        setData(payload)
        setSelectedSector(payload.sectors[0]?.categoryId ?? null)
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
  }, [months])

  const selected = data?.sectors.find((sector) => sector.categoryId === selectedSector) ?? null
  const chartData = useMemo(
    () =>
      (data?.sectors ?? []).map((sector) => ({
        name: `${sector.icon} ${sector.categoryNameEN}`,
        return: sector.lastMonthReturn,
        color: sector.color,
        id: sector.categoryId,
      })),
    [data],
  )
  const allMonths = data?.sectors[0]?.monthlyReturns.map((r) => r.yearMonth) ?? []

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-text-primary">Sector Rotation</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Monthly sector performance, ranking, and follow-on signals.
          </p>
        </div>

        <div className="flex gap-2">
          {[6, 12, 24].map((value) => (
            <button
              key={value}
              onClick={() => setMonths(value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-all ${
                months === value
                  ? "border-accent-green/50 bg-accent-green/10 text-accent-green"
                  : "border-bg-border text-text-secondary hover:border-accent-green/30"
              }`}
            >
              {value}M
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center text-text-muted">Loading sector data...</div>
      ) : error ? (
        <div className="rounded-2xl border border-accent-red/30 bg-accent-red/10 p-5 text-sm text-accent-red">
          {error}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            {data.sectors.slice(0, 3).map((sector) => (
              <button
                key={sector.categoryId}
                onClick={() => setSelectedSector(sector.categoryId)}
                className={`rounded-2xl border p-5 text-left transition-all ${
                  selectedSector === sector.categoryId
                    ? "border-accent-green/50 bg-accent-green/10"
                    : "border-bg-border bg-bg-card hover:border-accent-green/30"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-widest text-text-muted">Rank #{sector.rank}</div>
                    <div className="mt-2 font-semibold text-text-primary">
                      {sector.icon} {sector.categoryNameEN}
                    </div>
                    <div className="text-xs text-text-secondary">{sector.categoryNameTH}</div>
                  </div>
                  <div className={`font-mono text-lg font-bold ${sector.lastMonthReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                    {fmtPct(sector.lastMonthReturn)}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-bg-border bg-bg-card p-5 space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Leader / follower</div>
              {data.correlations.map((item) => (
                <div key={item.follower} className="flex items-center justify-between border-b border-bg-border/50 py-1.5 last:border-0">
                  <span className="text-sm text-text-secondary">{item.follower}</span>
                  <span className="font-mono text-xs text-accent-amber">{item.correlation}%</span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-bg-border bg-bg-card p-5 lg:col-span-2">
              <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Last month ranking</div>
              <div className="mt-4">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ left: 20, right: 20 }}
                    onClick={(e) => {
                      const id = e?.activePayload?.[0]?.payload?.id
                      if (id) setSelectedSector(id)
                    }}
                  >
                    <XAxis type="number" tickFormatter={(value) => `${value}%`} tick={{ fill: "#8888aa", fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={160} tick={{ fill: "#8888aa", fontSize: 11 }} />
                    <Tooltip
                      formatter={(value: number) => [fmtPct(value), "Return"]}
                      contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                      labelStyle={{ color: "#f0f0fa" }}
                    />
                    <Bar dataKey="return" radius={[0, 4, 4, 0]}>
                      {data.sectors.map((sector) => (
                        <Cell
                          key={sector.categoryId}
                          fill={sector.lastMonthReturn >= 0 ? sector.color : "#ff4d6d"}
                          opacity={selectedSector === sector.categoryId ? 1 : 0.65}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {selected && (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-bg-border bg-bg-card p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl border border-bg-border bg-bg-base px-3 py-2 font-mono text-xs text-text-muted">
                    {selected.icon}
                  </div>
                  <div>
                    <div className="font-semibold text-text-primary">{selected.categoryNameEN}</div>
                    <div className="text-xs text-text-secondary">{selected.categoryNameTH}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Avg monthly", value: fmtPct(selected.avgReturn) },
                    { label: "Win rate", value: `${selected.winRate.toFixed(1)}%` },
                    { label: "Max streak", value: `${selected.maxConsecMonths} mo` },
                    { label: "Current streak", value: `${selected.currentStreak} mo` },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg bg-bg-base p-3">
                      <div className="text-xs text-text-muted">{item.label}</div>
                      <div className="mt-1 font-mono font-semibold text-text-primary">{item.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-bg-border bg-bg-card p-5 lg:col-span-2">
                <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Monthly returns</div>
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead>
                      <tr>
                        <th className="pb-2 pr-4 text-left font-mono text-text-muted">Month</th>
                        <th className="pb-2 pr-4 text-right font-mono text-text-muted">Return</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.monthlyReturns.slice(-12).map((item) => (
                        <tr key={item.yearMonth} className="border-t border-bg-border/50">
                          <td className="py-2 pr-4 font-mono text-text-secondary">{item.yearMonth}</td>
                          <td className={`py-2 pr-4 text-right font-mono ${item.returnPct >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                            {fmtPct(item.returnPct)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-bg-border bg-bg-card p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Heatmap</div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr>
                    <th className="pb-2 pr-4 text-left font-mono text-text-muted">Sector</th>
                    {allMonths.slice(-12).map((month) => (
                      <th key={month} className="px-1 pb-2 text-center font-mono text-text-muted">
                        {month.slice(2)}
                      </th>
                    ))}
                    <th className="pb-2 pl-2 pr-1 text-right font-mono text-text-muted">Avg</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sectors.map((sector) => (
                    <tr
                      key={sector.categoryId}
                      onClick={() => setSelectedSector(sector.categoryId)}
                      className={`cursor-pointer border-t border-bg-border/50 transition-colors hover:bg-bg-hover ${
                        selectedSector === sector.categoryId ? "bg-bg-hover" : ""
                      }`}
                    >
                      <td className="py-1.5 pr-4 whitespace-nowrap font-medium text-text-secondary">
                        {sector.icon} {sector.categoryNameEN}
                      </td>
                      {sector.monthlyReturns.slice(-12).map((item) => (
                        <td key={item.yearMonth} className="px-1 text-center">
                          <span
                            className="inline-block min-w-[36px] rounded px-1 py-0.5 font-mono text-[10px]"
                            style={{
                              background:
                                item.returnPct > 0
                                  ? `rgba(0,229,160,${Math.min(Math.abs(item.returnPct) / 8, 1) * 0.35})`
                                  : `rgba(255,77,109,${Math.min(Math.abs(item.returnPct) / 8, 1) * 0.35})`,
                              color: item.returnPct > 2 ? "#00e5a0" : item.returnPct < -2 ? "#ff4d6d" : "#8888aa",
                            }}
                          >
                            {item.returnPct.toFixed(1)}
                          </span>
                        </td>
                      ))}
                      <td className={`px-2 text-right font-mono font-semibold ${sector.avgReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                        {fmtPct(sector.avgReturn)}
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
