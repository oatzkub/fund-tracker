export type SectorRole = "leader" | "follower" | "defensive"
export type SectorStyle = "growth" | "cyclical" | "defensive" | "income"

export interface GlobalSectorItem {
  sector: string
  etf: string
  ticker: string
  expenseRatio: string
  highlight: string
  role: SectorRole
  style: SectorStyle
}

export const GLOBAL_SECTORS: readonly GlobalSectorItem[] = [
  {
    sector: "Tech",
    etf: "iShares Global Tech",
    ticker: "IXN",
    expenseRatio: "0.39%",
    highlight: "Apple, Microsoft, NVIDIA, TSMC, ASML. Global tech leaders.",
    role: "leader",
    style: "growth",
  },
  {
    sector: "Financial Services",
    etf: "iShares Global Financials",
    ticker: "IXG",
    expenseRatio: "0.41%",
    highlight: "Global banks and financial institutions.",
    role: "leader",
    style: "cyclical",
  },
  {
    sector: "Consumer Cyclical",
    etf: "iShares Global Cons Disc",
    ticker: "RXI",
    expenseRatio: "0.41%",
    highlight: "Amazon, Tesla, LVMH, and discretionary spend.",
    role: "follower",
    style: "cyclical",
  },
  {
    sector: "Comm. Services",
    etf: "iShares Global Comm Serv",
    ticker: "IXP",
    expenseRatio: "0.41%",
    highlight: "Alphabet, Meta, Netflix.",
    role: "follower",
    style: "growth",
  },
  {
    sector: "Industrials",
    etf: "iShares Global Industrials",
    ticker: "EXI",
    expenseRatio: "0.41%",
    highlight: "Transportation, machinery, and aerospace.",
    role: "follower",
    style: "cyclical",
  },
  {
    sector: "Energy",
    etf: "iShares Global Energy",
    ticker: "IXC",
    expenseRatio: "0.41%",
    highlight: "Exxon Mobil, Shell, Chevron.",
    role: "follower",
    style: "cyclical",
  },
  {
    sector: "Consumer Defensive",
    etf: "iShares Global Cons Staples",
    ticker: "KXI",
    expenseRatio: "0.41%",
    highlight: "Nestle, P&G, Pepsi, lower volatility staples.",
    role: "defensive",
    style: "defensive",
  },
  {
    sector: "Basic Materials",
    etf: "iShares Global Metals & Mining",
    ticker: "PICK",
    expenseRatio: "0.39%",
    highlight: "Global mining and upstream materials.",
    role: "follower",
    style: "cyclical",
  },
  {
    sector: "Healthcare",
    etf: "iShares Global Healthcare",
    ticker: "IXJ",
    expenseRatio: "0.40%",
    highlight: "Global pharma and medical device leaders.",
    role: "defensive",
    style: "defensive",
  },
  {
    sector: "Utilities",
    etf: "iShares Global Utilities",
    ticker: "JXI",
    expenseRatio: "0.41%",
    highlight: "Power, water, clean energy, and yield.",
    role: "defensive",
    style: "defensive",
  },
  {
    sector: "Real Estate",
    etf: "iShares Global REIT",
    ticker: "REET",
    expenseRatio: "0.14%",
    highlight: "Global REITs and commercial property.",
    role: "defensive",
    style: "income",
  },
]

export const ROTATION_CYCLES = [
  {
    lead: "Tech",
    follow: "Comm. Services + Consumer Cyclical",
    note: "When confidence returns, money often moves into tech first, then into spending and communication.",
  },
  {
    lead: "Financials",
    follow: "Industrials + Basic Materials",
    note: "If rates rise or the economy stabilizes, financials often lead before manufacturing and materials follow.",
  },
  {
    lead: "Consumer Defensive",
    follow: "Utilities + Healthcare",
    note: "In risk-off phases, capital tends to hide in defensive sectors before broader safety trades follow.",
  },
] as const

export const TRAILING_STOP_LEVELS = [5, 10, 15] as const

export { estimateLeadMonths, estimateCountdownMonths, progressPercent } from "./rotation-logic"

export const SECTOR_ICONS: Record<string, string> = {
  IXN:  "💻",
  IXG:  "🏦",
  RXI:  "🛍️",
  IXP:  "📡",
  EXI:  "🏭",
  IXC:  "⚡",
  KXI:  "🛡️",
  PICK: "⛏️",
  IXJ:  "🏥",
  JXI:  "💡",
  REET: "🏘️",
  GLDM: "🥇",
  "USDTHB=X": "🇹🇭",
}

export const SECTOR_SHORT_NAMES: Record<string, string> = {
  IXN: "Tech",
  IXG: "Financial",
  RXI: "Consumer Cyclical",
  IXP: "Comm. Services",
  EXI: "Industrials",
  IXC: "Energy",
  KXI: "Consumer Defensive",
  PICK: "Basic Materials",
  IXJ: "Healthcare",
  JXI: "Utilities",
  REET: "Real Estate",
  GLDM: "Gold",
  "USDTHB=X": "USD/THB - อัตราแลกเปลี่ยน",
}

// Reference 52-week high + approximate current price for each global sector ETF
// Used as fallback when Yahoo Finance is unavailable
export const SECTOR_ATH_REFERENCE: Record<string, { ath: number; athDate: string; currentPrice: number }> = {
  IXN:  { ath: 149.83, athDate: "2026-06", currentPrice: 140.73 },
  IXG:  { ath: 130.29, athDate: "2025-07", currentPrice: 129.00 },
  RXI:  { ath: 213.77, athDate: "2025-07", currentPrice: 196.00 },
  IXP:  { ath: 126.92, athDate: "2025-07", currentPrice: 118.00 },
  EXI:  { ath: 203.20, athDate: "2025-07", currentPrice: 198.00 },
  IXC:  { ath: 59.18,  athDate: "2025-07", currentPrice: 51.00 },
  KXI:  { ath: 73.65,  athDate: "2025-07", currentPrice: 68.00 },
  PICK: { ath: 69.02,  athDate: "2025-07", currentPrice: 57.00 },
  IXJ:  { ath: 102.20, athDate: "2025-07", currentPrice: 99.00 },
  JXI:  { ath: 90.09,  athDate: "2025-07", currentPrice: 85.00 },
  REET: { ath: 28.27,  athDate: "2025-07", currentPrice: 27.80 },
  GLDM: { ath: 109.74, athDate: "2026-02", currentPrice: 81.29 },
  "USDTHB=X": { ath: 38.46, athDate: "2022-10", currentPrice: 36.20 },
}

export const ETF_AUM_WEIGHTS: Record<string, number> = {
  IXN:  9.13,
  IXG:  0.608,
  RXI:  0.255,
  IXP:  0.599,
  EXI:  1.41,
  IXC:  2.28,
  KXI:  1.04,
  PICK: 1.20,
  IXJ:  4.16,
  JXI:  0.325,
  REET: 1.50,
  GLDM: 8.50,
}

export const FIB_LEVELS = [0.236, 0.382, 0.5, 0.618, 0.786] as const

export const FIB_LABELS: Record<number, string> = {
  0.236: "23.6%",
  0.382: "38.2%",
  0.5: "50%",
  0.618: "61.8%",
  0.786: "78.6%",
}

export function calcDrawdownPct(current: number, ath: number): number {
  return ((ath - current) / ath) * 100
}

export interface FibZone {
  index: number
  level: number
  label: string
}

export function getFibZone(drawdownPct: number): FibZone {
  if (drawdownPct <= 23.6) return { index: 0, level: 0.236, label: "Above 23.6%" }
  if (drawdownPct <= 38.2) return { index: 1, level: 0.382, label: "23.6–38.2%" }
  if (drawdownPct <= 50)   return { index: 2, level: 0.5, label: "38.2–50%" }
  if (drawdownPct <= 61.8) return { index: 3, level: 0.618, label: "50–61.8%" }
  if (drawdownPct <= 78.6) return { index: 4, level: 0.786, label: "61.8–78.6%" }
  return { index: 5, level: 1, label: "Below 78.6%" }
}

export function getFibPrices(ath: number): { level: number; price: number }[] {
  return FIB_LEVELS.map(f => ({ level: f, price: +(ath * (1 - f)).toFixed(2) }))
}

export interface SwingLow {
  price: number
  date: string // "YYYY-MM" of the lowest weekly close
}

export interface LongTermLevels {
  swingLow: SwingLow | null
  poc: { price: number } | null
}

// Long-term support levels from a weekly price/volume series (5 years):
// - swingLow: the lowest weekly close in the series, with its month.
// - poc: Point of Control from a volume profile - weekly closes bucketed
//   into 24 price bins, volume summed per bin; the bin with the most
//   volume wins and the POC is its midpoint. This is the price where the
//   most trading happened, so it tends to act as long-term support /
//   resistance. Returns nulls when the series is too short or volume is
//   missing (e.g. forex pairs have no volume).
export function computeLongTermLevels(
  closes: number[],
  timestamps: number[],
  volumes: (number | null)[]
): LongTermLevels {
  const points = closes
    .map((p, i) => ({ p, t: timestamps[i] ?? 0, v: volumes[i] ?? 0 }))
    .filter((pt) => pt.p > 0 && pt.t > 0)
  if (points.length < 10) return { swingLow: null, poc: null }

  let low = points[0]
  for (const pt of points) if (pt.p < low.p) low = pt
  const swingLow: SwingLow = {
    price: +low.p.toFixed(2),
    date: new Date(low.t * 1000).toISOString().slice(0, 7),
  }

  const min = Math.min(...points.map((pt) => pt.p))
  const max = Math.max(...points.map((pt) => pt.p))
  const BINS = 24
  const width = (max - min) / BINS
  if (width <= 0) return { swingLow, poc: null }
  const volByBin = new Array<number>(BINS).fill(0)
  for (const pt of points) {
    const idx = Math.min(BINS - 1, Math.floor((pt.p - min) / width))
    volByBin[idx] += pt.v
  }
  const totalVol = volByBin.reduce((a, b) => a + b, 0)
  if (totalVol <= 0) return { swingLow, poc: null }
  let best = 0
  for (let i = 1; i < BINS; i++) if (volByBin[i] > volByBin[best]) best = i
  const poc = { price: +((min + (best + 0.5) * width).toFixed(2)) }
  return { swingLow, poc }
}

// Distance from the current price to a support/resistance level, in %.
// Positive = the level is below the price (support), negative = above
// it (resistance).
export function supportDistancePct(currentPrice: number, levelPrice: number): number {
  return ((currentPrice - levelPrice) / currentPrice) * 100
}

// "รับ · ห่าง X%" when the level is below the price, "ต้าน · ห่าง X%"
// when it is above it.
export function supportLabel(currentPrice: number, levelPrice: number): string {
  const d = supportDistancePct(currentPrice, levelPrice)
  return d >= 0 ? `รับ · ห่าง ${d.toFixed(1)}%` : `ต้าน · ห่าง ${Math.abs(d).toFixed(1)}%`
}

// The nearest support BELOW the current price, among the given levels.
// Returns the level price and its distance %, or null when every level
// sits above the price (no support below).
export function nearestSupport(
  currentPrice: number,
  levels: (number | null)[]
): { price: number; distancePct: number } | null {
  let best: { price: number; distancePct: number } | null = null
  for (const level of levels) {
    if (level == null || level > currentPrice) continue
    const d = supportDistancePct(currentPrice, level)
    if (best === null || d < best.distancePct) best = { price: level, distancePct: d }
  }
  return best
}

// Same as nearestSupport, but returns the key of the nearest level so a
// card can highlight that row (e.g. "ใกล้สุด").
export function nearestSupportKey(
  currentPrice: number,
  levels: { key: string; price: number | null }[]
): string | null {
  let best: { key: string; d: number } | null = null
  for (const level of levels) {
    if (level.price == null || level.price > currentPrice) continue
    const d = supportDistancePct(currentPrice, level.price)
    if (best === null || d < best.d) best = { key: level.key, d }
  }
  return best?.key ?? null
}

export function getDrawdownStyle(drawdownPct: number): { text: string; bg: string; bar: string } {
  if (drawdownPct <= 23.6) return { text: "text-accent-green", bg: "bg-accent-green/10", bar: "bg-accent-green" }
  if (drawdownPct <= 38.2) return { text: "text-accent-amber", bg: "bg-accent-amber/10", bar: "bg-accent-amber" }
  if (drawdownPct <= 50)   return { text: "text-accent-blue",  bg: "bg-accent-blue/10",  bar: "bg-accent-blue" }
  if (drawdownPct <= 61.8) return { text: "text-accent-purple",bg: "bg-accent-purple/10",bar: "bg-accent-purple" }
  return { text: "text-accent-red",    bg: "bg-accent-red/10",   bar: "bg-accent-red" }
}

const ROLE_SET = new Set<SectorRole>(["leader", "follower", "defensive"])

export function validateGlobalSectors(sectors: readonly GlobalSectorItem[] = GLOBAL_SECTORS) {
  if (sectors.length !== 11) {
    throw new Error(`Expected 11 global sectors, got ${sectors.length}`)
  }

  for (const sector of sectors) {
    if (!sector.sector || !sector.etf || !sector.ticker || !sector.expenseRatio || !sector.highlight) {
      throw new Error(`Global sector entry is incomplete: ${JSON.stringify(sector)}`)
    }

    if (!ROLE_SET.has(sector.role)) {
      throw new Error(`Invalid role for ${sector.ticker}: ${sector.role}`)
    }

    if (!/^[A-Z]{2,5}$/.test(sector.ticker)) {
      throw new Error(`Invalid ticker format for ${sector.ticker}`)
    }

    const haystack = `${sector.sector} ${sector.etf} ${sector.highlight}`
    if (/Thai|SCB|KASIKORN|BBLAM|PRINCIPAL|UOB/i.test(haystack)) {
      throw new Error(`Thai fund reference found in global ETF list: ${sector.ticker}`)
    }
  }
}

export function calculateEMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null
  const k = 2 / (period + 1)
  // Use simple average (SMA) of the first 'period' elements as the starting EMA
  let ema = prices.slice(0, period).reduce((sum, p) => sum + p, 0) / period
  
  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k)
  }
  return ema
}

export function calculateRSI(prices: number[], period: number = 14): number | null {
  if (prices.length < period + 1) return null

  let avgGain = 0
  let avgLoss = 0

  // First RSI value (SMA style)
  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1]
    if (diff > 0) {
      avgGain += diff
    } else {
      avgLoss += -diff
    }
  }

  avgGain /= period
  avgLoss /= period

  // Subsequent values (Wilder's smoothing)
  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1]
    const gain = diff > 0 ? diff : 0
    const loss = diff < 0 ? -diff : 0

    avgGain = (avgGain * (period - 1) + gain) / period
    avgLoss = (avgLoss * (period - 1) + loss) / period
  }

  if (avgLoss === 0) return 100
  const rs = avgGain / avgLoss
  return 100 - 100 / (1 + rs)
}

export const TARGET_ICONS: Record<string, string> = {
  AAPL: "🍎",
  GOOG: "🔍",
  TSM:  "🇹🇼",
  AMD:  "💻",
  VOO:  "🇺🇸",
  QQQM: "📈",
  SMH:  "⚡",
  AVUV: "💎",
  SCHD: "💵",
  VXUS: "🌐",
  VWO:  "🌏",
}

export const TARGET_DESCRIPTIONS: Record<string, string> = {
  AAPL: "Apple - ผลิตภัณฑ์ iPhone/Mac",
  GOOG: "Alphabet - ค้นหา Google/AI",
  TSM:  "TSMC - ผลิตชิปเซมิคอนดักเตอร์",
  AMD:  "AMD - ออกแบบชิป CPU/GPU/AI",
  VOO:  "Vanguard S&P 500 - หุ้นใหญ่สหรัฐ",
  QQQM: "Invesco Nasdaq 100 - หุ้นเติบโตสหรัฐ",
  SMH:  "VanEck Semiconductor - กลุ่มชิป & AI",
  AVUV: "Avantis US Small Value - หุ้นเล็กมูลค่าดี",
  SCHD: "Schwab Dividend - หุ้นปันผลเติบโต",
  VXUS: "Vanguard International - หุ้นนอกสหรัฐ",
  VWO:  "Vanguard Emerging - หุ้นตลาดเกิดใหม่",
}

export const TARGET_ATH_REFERENCE: Record<string, { ath: number; athDate: string; currentPrice: number }> = {
  AAPL: { ath: 237.07, athDate: "2024-07", currentPrice: 228.00 },
  GOOG: { ath: 191.85, athDate: "2024-07", currentPrice: 185.00 },
  TSM:  { ath: 193.02, athDate: "2024-07", currentPrice: 180.00 },
  AMD:  { ath: 227.30, athDate: "2024-03", currentPrice: 160.00 },
  VOO:  { ath: 520.15, athDate: "2024-07", currentPrice: 505.00 },
  QQQM: { ath: 206.80, athDate: "2024-07", currentPrice: 200.00 },
  SMH:  { ath: 280.50, athDate: "2024-07", currentPrice: 260.00 },
  AVUV: { ath: 98.40,  athDate: "2024-07", currentPrice: 95.00 },
  SCHD: { ath: 84.10,  athDate: "2024-07", currentPrice: 82.00 },
  VXUS: { ath: 66.80,  athDate: "2024-07", currentPrice: 64.00 },
  VWO:  { ath: 46.20,  athDate: "2024-07", currentPrice: 44.00 },
}

export const STATIC_MARKET_CAPS: Record<string, number> = {
  AAPL: 3400000000000,
  GOOG: 2300000000000,
  TSM:  900000000000,
  AMD:  250000000000,
  VOO:  500000000000,
  QQQM: 30000000000,
  SMH:  25000000000,
  AVUV: 12000000000,
  SCHD: 55000000000,
  VXUS: 60000000000,
  VWO:  80000000000,
  // Sector ETFs
  IXN: 5000000000,
  IXG: 2000000000,
  RXI: 1000000000,
  IXP: 1000000000,
  EXI: 1000000000,
  IXC: 2000000000,
  KXI: 1000000000,
  PICK: 1500000000,
  IXJ: 3000000000,
  JXI: 5000000000,
  REET: 1200000000,
  GLDM: 8000000000,
  "USDTHB=X": 0,
}



