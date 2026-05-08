"use client"
import { useEffect, useState } from "react"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LineChart, Line } from "recharts"
import { fmtPct, colorForReturn } from "@/lib/utils"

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
  const [months, setMonths] = useState(24)
  const [selectedSector, setSelectedSector] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/funds?months=${months}`)
      .then(r => r.json())
      .then(d => { setData(d); setSelectedSector(d.sectors[0]?.categoryId ?? null) })
      .finally(() => setLoading(false))
  }, [months])

  const selected = data?.sectors.find(s => s.categoryId === selectedSector)

  // Heat map: month × sector
  const allMonths = data?.sectors[0]?.monthlyReturns.map(r => r.yearMonth) ?? []

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Sector Rotation</h1>
          <p className="text-text-secondary text-sm mt-1">
            วัดผลตอบแทนรายเดือนแต่ละ sector • คลิก sector เพื่อดูรายละเอียด
          </p>
        </div>
        <div className="flex gap-2">
          {[6, 12, 24].map(m => (
            <button
              key={m}
              onClick={() => setMonths(m)}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all ${
                months === m
                  ? "bg-accent-green/10 border-accent-green/50 text-accent-green"
                  : "border-bg-border text-text-secondary hover:border-accent-green/30"
              }`}
            >
              {m}M
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40 text-text-muted">Loading...</div>
      ) : (
        <>
          {/* Sector ranking bars */}
          <div className="bg-bg-card border border-bg-border rounded-xl p-5">
            <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">
              ผลตอบแทนเดือนล่าสุด (Ranked)
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={data?.sectors.map(s => ({
                  name: s.icon + " " + s.categoryNameEN,
                  return: s.lastMonthReturn,
                  color: s.color,
                  id: s.categoryId
                }))}
                layout="vertical"
                margin={{ left: 20, right: 40 }}
                onClick={e => e?.activePayload && setSelectedSector(e.activePayload[0]?.payload?.id)}
              >
                <XAxis type="number" tickFormatter={v => v + "%"} tick={{ fill: "#8888aa", fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fill: "#8888aa", fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => [fmtPct(v), "Return"]}
                  contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                  labelStyle={{ color: "#f0f0fa" }}
                />
                <Bar dataKey="return" radius={[0, 4, 4, 0]}>
                  {data?.sectors.map((s, i) => (
                    <Cell
                      key={i}
                      fill={s.lastMonthReturn >= 0 ? s.color : "#ff4d6d"}
                      opacity={selectedSector === s.categoryId ? 1 : 0.65}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Detail + Chart */}
          {selected && (
            <div className="grid grid-cols-3 gap-4">
              {/* Stats */}
              <div className="bg-bg-card border border-bg-border rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{selected.icon}</span>
                  <div>
                    <div className="font-semibold">{selected.categoryNameTH}</div>
                    <div className="text-xs text-text-secondary">{selected.categoryNameEN}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Avg Monthly", value: fmtPct(selected.avgReturn) },
                    { label: "Win Rate",    value: selected.winRate.toFixed(1) + "%" },
                    { label: "Max Streak",  value: selected.maxConsecMonths + " เดือน" },
                    { label: "Now Streak",  value: selected.currentStreak + " เดือน" },
                  ].map(item => (
                    <div key={item.label} className="bg-bg-base rounded-lg p-3">
                      <div className="text-xs text-text-muted">{item.label}</div>
                      <div className="font-mono font-semibold text-text-primary mt-1">{item.value}</div>
                    </div>
                  ))}
                </div>

                {/* Correlations */}
                <div>
                  <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-2">
                    Sectors ที่มักตามมา
                  </div>
                  {data?.correlations.map(c => (
                    <div key={c.follower} className="flex justify-between py-1.5 border-b border-bg-border/50 last:border-0">
                      <span className="text-xs text-text-secondary">{c.follower}</span>
                      <span className="text-xs font-mono text-accent-amber">{c.correlation}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Monthly return chart */}
              <div className="col-span-2 bg-bg-card border border-bg-border rounded-xl p-5">
                <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">
                  Monthly Returns — {selected.categoryNameEN}
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={selected.monthlyReturns} margin={{ left: 0, right: 0 }}>
                    <XAxis dataKey="yearMonth" tick={{ fill: "#555566", fontSize: 9 }} tickFormatter={v => v.slice(2)} />
                    <YAxis tickFormatter={v => v + "%"} tick={{ fill: "#555566", fontSize: 10 }} />
                    <Tooltip
                      formatter={(v: number) => [fmtPct(v), "Return"]}
                      contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                    />
                    <Bar dataKey="returnPct" radius={[2, 2, 0, 0]}>
                      {selected.monthlyReturns.map((r, i) => (
                        <Cell key={i} fill={r.returnPct >= 0 ? selected.color : "#ff4d6d"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Heat map table */}
          <div className="bg-bg-card border border-bg-border rounded-xl p-5 overflow-x-auto">
            <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">
              Sector Heatmap — ผลตอบแทนรายเดือน
            </div>
            <table className="text-xs w-full">
              <thead>
                <tr>
                  <th className="text-left text-text-muted pb-2 pr-4 font-mono w-32">Sector</th>
                  {allMonths.slice(-12).map(m => (
                    <th key={m} className="text-text-muted pb-2 px-1 font-mono text-center whitespace-nowrap">
                      {m.slice(2)}
                    </th>
                  ))}
                  <th className="text-text-muted pb-2 px-2 font-mono text-right">Avg</th>
                </tr>
              </thead>
              <tbody>
                {data?.sectors.map(s => (
                  <tr
                    key={s.categoryId}
                    onClick={() => setSelectedSector(s.categoryId)}
                    className={`cursor-pointer hover:bg-bg-hover transition-colors ${selectedSector === s.categoryId ? "bg-bg-hover" : ""}`}
                  >
                    <td className="py-1.5 pr-4 font-medium text-text-secondary whitespace-nowrap">
                      {s.icon} {s.categoryNameEN}
                    </td>
                    {s.monthlyReturns.slice(-12).map(r => (
                      <td key={r.yearMonth} className="px-1 text-center">
                        <span
                          className="inline-block rounded px-1 py-0.5 font-mono text-[10px] min-w-[36px]"
                          style={{
                            background: r.returnPct > 0
                              ? `rgba(0,229,160,${Math.min(Math.abs(r.returnPct) / 8, 1) * 0.4})`
                              : `rgba(255,77,109,${Math.min(Math.abs(r.returnPct) / 8, 1) * 0.4})`,
                            color: r.returnPct > 2 ? "#00e5a0" : r.returnPct < -2 ? "#ff4d6d" : "#8888aa"
                          }}
                        >
                          {r.returnPct.toFixed(1)}
                        </span>
                      </td>
                    ))}
                    <td className={`px-2 text-right font-mono font-semibold ${s.avgReturn >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                      {fmtPct(s.avgReturn)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
