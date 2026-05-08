"use client"
import { useEffect, useState } from "react"
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts"
import { fmtPct, fmtUSD } from "@/lib/utils"

const COINS = [
  { id: "bitcoin",     symbol: "BTC", name: "Bitcoin",  color: "#f7931a" },
  { id: "ethereum",    symbol: "ETH", name: "Ethereum", color: "#627eea" },
  { id: "solana",      symbol: "SOL", name: "Solana",   color: "#9945ff" },
  { id: "binancecoin", symbol: "BNB", name: "BNB",      color: "#f0b90b" },
]

interface CoinPrice {
  id: string; symbol: string; name: string
  current_price: number
  price_change_percentage_24h: number
  high_24h: number; low_24h: number
  market_cap: number
}

interface OHLCPoint { time: number; open: number; high: number; low: number; close: number }
interface PricePoint { timestamp: number; price: number }

interface StopLevel {
  percent: 5 | 10 | 15
  stopPrice: number
  distancePct: number
  triggered: boolean
}

interface TrailingStopData {
  currentPrice: number
  localHigh: number
  localHighDate: string
  daysFromHigh: number
  drawdownFromHigh: number
  stops: StopLevel[]
  prices: PricePoint[]
}

function calcTrailingStop(ohlc: OHLCPoint[], prices: PricePoint[], currentPrice: number): TrailingStopData {
  let localHigh = 0, localHighTime = 0
  for (const c of ohlc) {
    if (c.high > localHigh) { localHigh = c.high; localHighTime = c.time }
  }

  const now = Date.now() / 1000
  const daysFromHigh = Math.floor((now - localHighTime) / 86400)
  const drawdownFromHigh = localHigh > 0 ? ((currentPrice - localHigh) / localHigh) * 100 : 0

  const stops: StopLevel[] = ([5, 10, 15] as const).map(percent => {
    const stopPrice = localHigh * (1 - percent / 100)
    return {
      percent,
      stopPrice,
      distancePct: ((currentPrice - stopPrice) / currentPrice) * 100,
      triggered: currentPrice <= stopPrice
    }
  })

  return {
    currentPrice, localHigh,
    localHighDate: new Date(localHighTime * 1000).toLocaleDateString("th-TH"),
    daysFromHigh, drawdownFromHigh, stops, prices
  }
}

export default function CryptoPage() {
  const [prices, setPrices] = useState<CoinPrice[]>([])
  const [selected, setSelected] = useState("bitcoin")
  const [stopData, setStopData] = useState<Record<string, TrailingStopData>>({})
  const [loadingPrices, setLoadingPrices] = useState(true)
  const [loadingChart, setLoadingChart] = useState(false)
  const [stopPct, setStopPct] = useState<5 | 10 | 15>(10)
  const [lookback, setLookback] = useState(90) // days for local high

  // Fetch prices every 60s
  useEffect(() => {
    const load = () => {
      fetch("/api/crypto/prices")
        .then(r => r.json())
        .then(d => { setPrices(d); setLoadingPrices(false) })
        .catch(() => setLoadingPrices(false))
    }
    load()
    const interval = setInterval(load, 60000)
    return () => clearInterval(interval)
  }, [])

  // Fetch OHLC for selected coin
  useEffect(() => {
    if (!prices.length) return
    setLoadingChart(true)
    fetch(`/api/crypto/history/${selected}`)
      .then(r => r.json())
      .then(d => {
        const coin = prices.find(p => p.id === selected)
        if (!coin) return
        const data = calcTrailingStop(d.ohlc ?? [], d.prices ?? [], coin.current_price)
        setStopData(prev => ({ ...prev, [selected]: data }))
      })
      .finally(() => setLoadingChart(false))
  }, [selected, prices])

  const selectedCoin = COINS.find(c => c.id === selected)!
  const selectedPrice = prices.find(p => p.id === selected)
  const selectedStop = stopData[selected]

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="font-display text-3xl font-bold">Crypto Trailing Stop</h1>
        <p className="text-text-secondary text-sm mt-1">
          คำนวณ trailing stop 5 / 10 / 15% จาก local high (90 วัน) • ข้อมูลจาก CoinGecko
        </p>
      </div>

      {/* Coin selector */}
      <div className="flex gap-3">
        {COINS.map(coin => {
          const p = prices.find(x => x.id === coin.id)
          return (
            <button key={coin.id} onClick={() => setSelected(coin.id)}
              className={`flex-1 bg-bg-card border rounded-xl p-4 transition-all text-left ${
                selected === coin.id
                  ? "border-opacity-80"
                  : "border-bg-border hover:bg-bg-hover"
              }`}
              style={selected === coin.id ? { borderColor: coin.color, boxShadow: `0 0 20px ${coin.color}20` } : {}}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: coin.color }} />
                <span className="font-mono font-bold text-sm">{coin.symbol}</span>
                <span className="text-xs text-text-secondary">{coin.name}</span>
              </div>
              {p ? (
                <>
                  <div className="font-mono text-lg font-bold text-text-primary">
                    {fmtUSD(p.current_price)}
                  </div>
                  <div className={`text-xs font-mono mt-0.5 ${p.price_change_percentage_24h >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                    {fmtPct(p.price_change_percentage_24h)} 24h
                  </div>
                </>
              ) : (
                <div className="text-text-muted text-sm">Loading...</div>
              )}
            </button>
          )
        })}
      </div>

      {/* Stop % selector */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-text-secondary">Trailing Stop:</span>
        {([5, 10, 15] as const).map(pct => (
          <button key={pct} onClick={() => setStopPct(pct)}
            className={`px-4 py-2 text-sm font-mono rounded-lg border transition-all ${
              stopPct === pct
                ? "bg-accent-red/10 border-accent-red/50 text-accent-red"
                : "border-bg-border text-text-secondary hover:border-accent-red/30"
            }`}>
            -{pct}%
          </button>
        ))}
      </div>

      {/* Main content */}
      {loadingPrices ? (
        <div className="h-40 flex items-center justify-center text-text-muted">Loading prices...</div>
      ) : selectedStop ? (
        <div className="grid grid-cols-3 gap-4">
          {/* Stop levels */}
          <div className="space-y-3">
            {/* Local high info */}
            <div className="bg-bg-card border border-bg-border rounded-xl p-4">
              <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-3">Local High (90d)</div>
              <div className="text-2xl font-mono font-bold" style={{ color: selectedCoin.color }}>
                {fmtUSD(selectedStop.localHigh)}
              </div>
              <div className="text-xs text-text-secondary mt-1">
                เมื่อ {selectedStop.daysFromHigh} วันก่อน ({selectedStop.localHighDate})
              </div>
              <div className="mt-3 pt-3 border-t border-bg-border">
                <div className="text-xs text-text-muted mb-1">Drawdown จาก High</div>
                <div className={`text-lg font-mono font-bold ${selectedStop.drawdownFromHigh < 0 ? "text-accent-red" : "text-accent-green"}`}>
                  {fmtPct(selectedStop.drawdownFromHigh)}
                </div>
              </div>
            </div>

            {/* Stop levels */}
            {selectedStop.stops.map(stop => (
              <div key={stop.percent}
                className={`bg-bg-card border rounded-xl p-4 transition-all ${
                  stop.triggered
                    ? "border-accent-red/60 bg-accent-red/5 glow-red"
                    : stop.percent === stopPct
                    ? "border-accent-amber/40"
                    : "border-bg-border"
                }`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-sm font-bold">-{stop.percent}% Stop</span>
                  {stop.triggered ? (
                    <span className="text-[10px] bg-accent-red/20 text-accent-red px-2 py-0.5 rounded font-mono">TRIGGERED</span>
                  ) : (
                    <span className="text-[10px] bg-accent-green/10 text-accent-green px-2 py-0.5 rounded font-mono">SAFE</span>
                  )}
                </div>
                <div className="font-mono text-lg font-bold text-text-primary">
                  {fmtUSD(stop.stopPrice)}
                </div>
                <div className="text-xs text-text-secondary mt-1">
                  ห่างจากราคาปัจจุบัน: <span className={stop.distancePct > 0 ? "text-accent-green" : "text-accent-red"}>
                    {fmtPct(stop.distancePct)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Chart */}
          <div className="col-span-2 bg-bg-card border border-bg-border rounded-xl p-5">
            <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-4">
              Price Chart (30d) + Trailing Stop Levels
            </div>
            {loadingChart ? (
              <div className="h-64 flex items-center justify-center text-text-muted">Loading chart...</div>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart
                  data={selectedStop.prices.map(p => ({
                    date: new Date(p.timestamp * 1000).toLocaleDateString("th-TH", { month: "short", day: "numeric" }),
                    price: p.price
                  }))}
                >
                  <defs>
                    <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={selectedCoin.color} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={selectedCoin.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: "#555566", fontSize: 10 }} />
                  <YAxis
                    tickFormatter={v => `$${(v/1000).toFixed(0)}K`}
                    tick={{ fill: "#555566", fontSize: 10 }}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip
                    contentStyle={{ background: "#111118", border: "1px solid #1e1e2e", borderRadius: 8 }}
                    formatter={(v: number) => [fmtUSD(v), "Price"]}
                  />
                  {/* Trailing stop lines */}
                  {selectedStop.stops.map(stop => (
                    <ReferenceLine
                      key={stop.percent}
                      y={stop.stopPrice}
                      stroke={stop.triggered ? "#ff4d6d" : stop.percent === stopPct ? "#fbbf24" : "#555566"}
                      strokeDasharray="4 4"
                      strokeWidth={stop.percent === stopPct ? 2 : 1}
                      label={{
                        value: `-${stop.percent}%  ${fmtUSD(stop.stopPrice)}`,
                        position: "insideRight",
                        fill: stop.triggered ? "#ff4d6d" : "#8888aa",
                        fontSize: 10
                      }}
                    />
                  ))}
                  {/* Local high */}
                  <ReferenceLine
                    y={selectedStop.localHigh}
                    stroke={selectedCoin.color}
                    strokeDasharray="6 3"
                    strokeWidth={1.5}
                    label={{ value: `High: ${fmtUSD(selectedStop.localHigh)}`, position: "insideRight", fill: selectedCoin.color, fontSize: 10 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke={selectedCoin.color}
                    fill="url(#priceGrad)"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {/* All coins summary */}
            <div className="mt-4 pt-4 border-t border-bg-border">
              <div className="text-xs text-text-muted font-mono uppercase tracking-wider mb-3">All Coins Summary</div>
              <div className="grid grid-cols-4 gap-2">
                {prices.map(coin => {
                  const coinStop = stopData[coin.id]
                  const c = COINS.find(x => x.id === coin.id)!
                  const chosenStop = coinStop?.stops.find(s => s.percent === stopPct)
                  return (
                    <button key={coin.id} onClick={() => setSelected(coin.id)}
                      className={`bg-bg-base rounded-lg p-3 text-left transition-all hover:bg-bg-hover border ${
                        selected === coin.id ? "border-opacity-60" : "border-transparent"
                      }`}
                      style={selected === coin.id ? { borderColor: c?.color } : {}}>
                      <div className="text-xs font-mono font-bold mb-1">{coin.symbol.toUpperCase()}</div>
                      {chosenStop ? (
                        <div className={`text-[10px] font-mono ${chosenStop.triggered ? "text-accent-red" : "text-accent-green"}`}>
                          {chosenStop.triggered ? "⚠ TRIGGERED" : "✓ SAFE"}
                        </div>
                      ) : (
                        <div className="text-[10px] text-text-muted">—</div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-40 flex items-center justify-center text-text-muted">
          {loadingChart ? "Loading chart data..." : "Select a coin to view trailing stop"}
        </div>
      )}
    </div>
  )
}
