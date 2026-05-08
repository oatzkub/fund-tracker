export type SectorRole = "leader" | "follower" | "defensive"
export type SectorStyle = "growth" | "cyclical" | "defensive" | "income"

export interface GlobalSectorItem {
  sector: string
  etf: string
  ticker: string
  expenseRatio: string
  highlight: string
  role: SectorRole
  rotationScore: number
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
    rotationScore: 100,
    style: "growth",
  },
  {
    sector: "Financial Services",
    etf: "iShares Global Financials",
    ticker: "IXG",
    expenseRatio: "0.41%",
    highlight: "Global banks and financial institutions.",
    role: "leader",
    rotationScore: 95,
    style: "cyclical",
  },
  {
    sector: "Consumer Cyclical",
    etf: "iShares Global Cons Disc",
    ticker: "RXI",
    expenseRatio: "0.41%",
    highlight: "Amazon, Tesla, LVMH, and discretionary spend.",
    role: "follower",
    rotationScore: 92,
    style: "cyclical",
  },
  {
    sector: "Comm. Services",
    etf: "iShares Global Comm Serv",
    ticker: "IXP",
    expenseRatio: "0.41%",
    highlight: "Alphabet, Meta, Netflix.",
    role: "follower",
    rotationScore: 90,
    style: "growth",
  },
  {
    sector: "Industrials",
    etf: "iShares Global Industrials",
    ticker: "EXI",
    expenseRatio: "0.41%",
    highlight: "Transportation, machinery, and aerospace.",
    role: "follower",
    rotationScore: 86,
    style: "cyclical",
  },
  {
    sector: "Energy",
    etf: "iShares Global Energy",
    ticker: "IXC",
    expenseRatio: "0.41%",
    highlight: "Exxon Mobil, Shell, Chevron.",
    role: "follower",
    rotationScore: 84,
    style: "cyclical",
  },
  {
    sector: "Consumer Defensive",
    etf: "iShares Global Cons Staples",
    ticker: "KXI",
    expenseRatio: "0.41%",
    highlight: "Nestle, P&G, Pepsi, lower volatility staples.",
    role: "defensive",
    rotationScore: 82,
    style: "defensive",
  },
  {
    sector: "Basic Materials",
    etf: "iShares Global Metals & Mining",
    ticker: "PICK",
    expenseRatio: "0.39%",
    highlight: "Global mining and upstream materials.",
    role: "follower",
    rotationScore: 80,
    style: "cyclical",
  },
  {
    sector: "Healthcare",
    etf: "iShares Global Healthcare",
    ticker: "IXJ",
    expenseRatio: "0.40%",
    highlight: "Global pharma and medical device leaders.",
    role: "defensive",
    rotationScore: 78,
    style: "defensive",
  },
  {
    sector: "Utilities",
    etf: "iShares Global Utilities",
    ticker: "JXI",
    expenseRatio: "0.41%",
    highlight: "Power, water, clean energy, and yield.",
    role: "defensive",
    rotationScore: 76,
    style: "defensive",
  },
  {
    sector: "Real Estate",
    etf: "iShares Global REIT",
    ticker: "REET",
    expenseRatio: "0.14%",
    highlight: "Global REITs and commercial property.",
    role: "defensive",
    rotationScore: 74,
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
