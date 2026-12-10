"use client"

import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { calculateTrailingStop, TRACKED_COINS, type CoinId, type CoinPrice, type OHLCData } from "@/lib/coins"
import { nearestSupportKey, supportLabel } from "@/lib/dashboard-data"
import MarketStatus from "@/components/market-status"
import { fmtPct, fmtUSD } from "@/lib/utils"

const COINS: Array<(typeof TRACKED_COINS)[CoinId]> = Object.values(TRACKED_COINS)

interface PriceHistoryResponse {
  ohlc: OHLCData[]
  prices: { timestamp: number; price: number }[]
  source?: string
}

// Long-term support levels from /api/ath (weekly EMA 50/200, 5y volume
// POC, weekly RSI) - same data the home page cards show.
interface AthLevels {
  ema50: number | null
  ema200: number | null
  poc: { price: number } | null
  rsi: number | null
}

export default function CryptoPage() {
  const [prices, setPrices] = useState<CoinPrice[]>([])
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [selected, setSelected] = useState<CoinId>("bitcoin")
  const [history, setHistory] = useState<PriceHistoryResponse | null>(null)
  const [loadingPrices, setLoadingPrices] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // History failure is kept separate from price failure: if OHLC/history
  // for one coin is unavailable, prices still show and only that coin's
  // trailing stop is marked unavailable.
  const [historyError, setHistoryError] = useState<string | null>(null)
  // Long-term supports, fetched once from /api/ath. A failure here only
  // hides the support rows - prices and trailing stops keep working.
  const [athLevels, setAthLevels] = useState<Record<string, AthLevels>>({})

  useEffect(() => {
    let alive = true
    fetch("/api/ath", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        if (!alive) return
        const map: Record<string, AthLevels> = {}
        for (const c of d.cryptos ?? []) {
          map[c.id] = {
            ema50: c.ema50 ?? null,
            ema200: c.ema200 ?? null,
            poc: c.poc ?? null,
            rsi: c.rsi ?? null,
          }
        }
        setAthLevels(map)
      })
      .catch(() => { /* support rows stay hidden */ })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true

    const loadPrices = async () => {
      try {
        setError(null)
        const response = await fetch("/api/crypto/prices", { cache: "no-store" })
        if (!response.ok) throw new Error(`Price request failed (${response.status})`)
        const payload = await response.json()
        if (!alive) return
        setPrices(payload)
        setLastUpdated(Array.isArray(payload) && payload[0]?.last_updated ? String(payload[0].last_updated) : null)
      } catch (err) {
        if (!alive) return
        setError(err instanceof Error ? err.message : "Failed to load prices")
      } finally {
        if (alive) setLoadingPrices(false)
      }
    }

    loadPrices()
    const timer = window.setInterval(loadPrices, 60_000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    let alive = true
    if (!selected) return

    const loadHistory = async () => {
      try {
        setLoadingHistory(true)
        setHistoryError(null)
        setHistory(null)
        const response = await fetch(`/api/crypto/history/${selected}`, { cache: "no-store" })
        if (!response.ok) throw new Error(`History request failed (${response.status})`)
        const payload: PriceHistoryResponse = await response.json()
        if (!alive) return
        setHistory(payload)
      } catch (err) {
        if (!alive) return
        setHistoryError(err instanceof Error ? err.message : "Failed to load history")
      } finally {
        if (alive) setLoadingHistory(false)
      }
    }

    loadHistory()
    return () => {
      alive = false
    }
  }, [selected])

  const selectedCoin = useMemo(() => COINS.find((coin) => coin.id === selected) ?? COINS[0], [selected])
  const selectedPrice = prices.find((coin) => coin.id === selected)
  // Prices come only from Yahoo Finance - see lib/yahoo-crypto.ts.
  const stop = useMemo(() => {
    if (!history || !selectedPrice) return null
    return calculateTrailingStop(selected, history.ohlc, selectedPrice.current_price)
  }, [history, selected, selectedPrice])

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-text-primary">Crypto Trailing Stop</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Monitor BTC, ETH, SOL, BNB and HYPE with a simple local-high trailing stop rule.
          Each card also shows the long-term supports — weekly EMA 50/200, the 5y volume-profile POC and weekly RSI.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MarketStatus />
          <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1 font-mono text-xs text-text-muted">
            Last updated (Yahoo Finance): {lastUpdated ? new Date(lastUpdated).toLocaleString("en-US") : "…"} · Refreshes every 60s
          </span>
        </div>
        <p className="mt-2 text-xs text-text-muted">Crypto trades 24/7 — the US-market badge above only explains ETF/stock prices.</p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-accent-red/30 bg-accent-red/10 p-5 text-sm text-accent-red">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-4">
        {COINS.map((coin) => {
          const current = prices.find((item) => item.id === coin.id)
          const active = selected === coin.id
          const levels = athLevels[coin.id]
          // Closest support below the price is marked ใกล้สุด.
          const nearestKey = current && levels
            ? nearestSupportKey(current.current_price, [
                { key: "ema50", price: levels.ema50 },
                { key: "ema200", price: levels.ema200 },
                { key: "poc", price: levels.poc?.price ?? null },
              ])
            : null
          const levelColor = (level: number | null) =>
            current && level != null && current.current_price >= level ? "text-accent-green" : "text-accent-red"
          const nearestBadge = (key: string) =>
            nearestKey === key ? <span className="font-semibold text-accent-blue"> · ใกล้สุด</span> : null

          return (
            <button
              key={coin.id}
              onClick={() => setSelected(coin.id)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                active ? "border-accent-blue/60 bg-accent-blue/10" : "border-bg-border bg-bg-card hover:bg-bg-hover"
              }`}
              style={active ? { boxShadow: `0 0 20px ${coin.color}20` } : undefined}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-widest text-text-muted">{coin.symbol}</div>
                  <div className="mt-1 font-semibold text-text-primary">{coin.name}</div>
                </div>
                <div className="h-3 w-3 rounded-full" style={{ background: coin.color }} />
              </div>
              {current ? (
                <div className="mt-3">
                  <div className="font-mono text-lg font-bold text-text-primary">{fmtUSD(current.current_price)}</div>
                  <div className={`mt-1 font-mono text-xs ${current.price_change_percentage_24h >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                    {fmtPct(current.price_change_percentage_24h)} 24h
                  </div>
                  {levels ? (
                    <div className="mt-3 space-y-1 border-t border-bg-border/30 pt-2 font-mono text-[10px] text-text-secondary">
                      <div className="flex justify-between">
                        <span>W.EMA 50</span>
                        <span className={`font-semibold ${levelColor(levels.ema50)}`}>
                          {levels.ema50 != null ? fmtUSD(levels.ema50) : "N/A"}
                          {levels.ema50 != null && (current.current_price >= levels.ema50 ? " ▲" : " ▼")}
                          {levels.ema50 != null ? <span className="font-normal whitespace-nowrap"> · {supportLabel(current.current_price, levels.ema50)}</span> : null}
                          {levels.ema50 != null ? nearestBadge("ema50") : null}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>W.EMA 200</span>
                        <span className={`font-semibold ${levelColor(levels.ema200)}`}>
                          {levels.ema200 != null ? fmtUSD(levels.ema200) : "N/A"}
                          {levels.ema200 != null && (current.current_price >= levels.ema200 ? " ▲" : " ▼")}
                          {levels.ema200 != null ? <span className="font-normal whitespace-nowrap"> · {supportLabel(current.current_price, levels.ema200)}</span> : null}
                          {levels.ema200 != null ? nearestBadge("ema200") : null}
                        </span>
                      </div>
                      {levels.poc ? (
                        <div className="flex justify-between">
                          <span>POC 5y</span>
                          <span className={`font-semibold ${levelColor(levels.poc.price)}`}>
                            {fmtUSD(levels.poc.price)} <span className="font-normal whitespace-nowrap">· {supportLabel(current.current_price, levels.poc.price)}</span>
                            {nearestBadge("poc")}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex justify-between">
                        <span>W.RSI (14)</span>
                        <span className={`font-semibold ${levels.rsi != null && levels.rsi <= 45 ? "text-accent-green" : levels.rsi != null && levels.rsi >= 70 ? "text-accent-red" : "text-text-primary"}`}>
                          {levels.rsi != null ? levels.rsi.toFixed(1) : "N/A"}
                          {levels.rsi != null && levels.rsi <= 30 ? <span> · Oversold</span> : levels.rsi != null && levels.rsi <= 40 ? <span className="font-normal text-text-muted"> · ใกล้ Oversold</span> : null}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="mt-3 text-sm text-text-muted">Loading price...</div>
              )}
            </button>
          )
        })}
      </div>

      {loadingPrices ? (
        <div className="flex h-40 items-center justify-center text-text-muted">Loading market data...</div>
      ) : loadingHistory ? (
        <div className="flex h-40 items-center justify-center text-text-muted">Loading history...</div>
      ) : !stop ? (
        <div className="flex h-40 items-center justify-center px-4 text-center text-text-muted">
          {historyError
            ? `Trailing stop unavailable for ${selectedCoin.symbol} — history fetch failed (${historyError}). Prices above are still live; try another coin.`
            : "Select a coin to view trailing stop levels."}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="rounded-2xl border border-bg-border bg-bg-card p-4">
              <div className="text-xs font-mono uppercase tracking-wider text-text-muted">Selected asset</div>
              <div className="mt-2 font-semibold text-text-primary">{selectedCoin.symbol} - {selectedCoin.name}</div>
              <div className="mt-3 text-xs text-text-secondary">Local high date: {stop.localHighDate}</div>
              <div className="mt-1 text-xs text-text-secondary">Days from high: {stop.daysFromHigh}</div>
              <div className="mt-3 border-t border-bg-border pt-3">
                <div className="text-xs text-text-muted">Drawdown from high</div>
                <div className={`mt-1 font-mono text-lg font-bold ${stop.drawdownFromHigh < 0 ? "text-accent-red" : "text-accent-green"}`}>
                  {fmtPct(stop.drawdownFromHigh)}
                </div>
              </div>
            </div>

            {stop.trailingStops.map((level) => (
              <div
                key={level.percent}
                className={`rounded-2xl border p-4 ${
                  level.triggered ? "border-accent-red/50 bg-accent-red/10" : "border-bg-border bg-bg-card"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="font-mono text-sm font-bold">-{level.percent}% stop</div>
                  <div className={`rounded px-2 py-0.5 font-mono text-[10px] ${level.triggered ? "bg-accent-red/20 text-accent-red" : "bg-accent-green/10 text-accent-green"}`}>
                    {level.triggered ? "TRIGGERED" : "SAFE"}
                  </div>
                </div>
                <div className="mt-2 font-mono text-lg font-bold text-text-primary">{fmtUSD(level.stopPrice)}</div>
                <div className="mt-1 text-xs text-text-secondary">
                  Distance from current: <span className={level.distancePercent > 0 ? "text-accent-green" : "text-accent-red"}>{fmtPct(level.distancePercent)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-bg-border bg-bg-card p-5 lg:col-span-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-text-muted">
              <span>Price chart</span>
              <span className="rounded border border-bg-border bg-bg-base px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-text-muted">
                History: Yahoo Finance (90 days)
              </span>
            </div>
            {loadingHistory ? (
              <div className="flex h-64 items-center justify-center text-text-muted">Loading history...</div>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart
                  data={history?.prices.map((point) => ({
                    date: new Date(point.timestamp * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                    price: point.price,
                  })) ?? []}
                >
                  <defs>
                    <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={selectedCoin.color} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={selectedCoin.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: "#555566", fontSize: 10 }} />
                  <YAxis
                    tick={{ fill: "#555566", fontSize: 10 }}
                    tickFormatter={(value: number) =>
                      value < 1 ? `$${value.toFixed(4)}` : value >= 1000 ? `$${(value / 1000).toFixed(0)}K` : `$${value.toFixed(0)}`
                    }
                  />
                  <Tooltip
                    contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                    formatter={(value: number) => [fmtUSD(value), "Price"]}
                  />
                  <ReferenceLine
                    y={stop.localHigh}
                    stroke={selectedCoin.color}
                    strokeDasharray="6 3"
                    label={{ value: `High: ${fmtUSD(stop.localHigh)}`, position: "insideRight", fill: selectedCoin.color, fontSize: 10 }}
                  />
                  {stop.trailingStops.map((level) => (
                    <ReferenceLine
                      key={level.percent}
                      y={level.stopPrice}
                      stroke={level.triggered ? "#ff4d6d" : "#555566"}
                      strokeDasharray="4 4"
                      label={{
                        value: `-${level.percent}% ${fmtUSD(level.stopPrice)}`,
                        position: "insideRight",
                        fill: level.triggered ? "#ff4d6d" : "#8888aa",
                        fontSize: 10,
                      }}
                    />
                  ))}
                  <Area type="monotone" dataKey="price" stroke={selectedCoin.color} fill="url(#priceFill)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}

            <div className="mt-4 rounded-2xl border border-bg-border bg-bg-base p-4 text-sm text-text-secondary">
              Formula: <span className="font-mono text-text-primary">StopPrice = LocalHigh * (1 - TrailingPercentage / 100)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

