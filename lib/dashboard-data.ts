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
    etf: "Vanguard Information Tech",
    ticker: "VGT",
    expenseRatio: "0.10%",
    highlight: "Apple, Microsoft, NVIDIA. Fastest growth exposure.",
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

export { estimateLeadMonths, estimateCountdownMonths, progressPercent } from "./rotation-logic.js"

export const SECTOR_ICONS: Record<string, string> = {
  VGT:  "💻",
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
  GLD:  "🥇",
}

export const SECTOR_SHORT_NAMES: Record<string, string> = {
  VGT: "Tech",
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
  GLD: "Gold",
}

// Reference ATH + approximate current price for each global sector ETF
// Source: approximate market data (for research/education use)
export const SECTOR_ATH_REFERENCE: Record<string, { ath: number; athDate: string; currentPrice: number }> = {
  VGT:  { ath: 645.00, athDate: "2024-12-16", currentPrice: 592.00 },
  IXG:  { ath: 112.50, athDate: "2024-09-27", currentPrice: 97.80 },
  RXI:  { ath: 157.80, athDate: "2024-10-14", currentPrice: 133.50 },
  IXP:  { ath: 104.20, athDate: "2024-11-22", currentPrice: 96.40 },
  EXI:  { ath: 107.30, athDate: "2024-09-30", currentPrice: 100.20 },
  IXC:  { ath: 56.80,  athDate: "2022-06-08", currentPrice: 51.30 },
  KXI:  { ath: 83.50,  athDate: "2024-09-30", currentPrice: 76.90 },
  PICK: { ath: 51.20,  athDate: "2024-05-20", currentPrice: 43.60 },
  IXJ:  { ath: 107.60, athDate: "2024-09-30", currentPrice: 99.80 },
  JXI:  { ath: 79.40,  athDate: "2024-09-30", currentPrice: 73.20 },
  REET: { ath: 28.60,  athDate: "2024-09-30", currentPrice: 25.10 },
  GLD:  { ath: 218.00, athDate: "2024-10-30", currentPrice: 205.80 },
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
