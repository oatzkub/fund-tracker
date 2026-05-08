export const GLOBAL_SECTORS = [
  { sector: "Tech", etf: "Vanguard Information Tech", ticker: "VGT", expenseRatio: "0.10%", highlight: "Apple, Microsoft, NVIDIA. Fastest growth exposure." },
  { sector: "Financial Services", etf: "iShares Global Financials", ticker: "IXG", expenseRatio: "0.41%", highlight: "Global banks and financial institutions." },
  { sector: "Healthcare", etf: "iShares Global Healthcare", ticker: "IXJ", expenseRatio: "0.40%", highlight: "Global pharma and medical device leaders." },
  { sector: "Consumer Cyclical", etf: "iShares Global Cons Disc", ticker: "RXI", expenseRatio: "0.41%", highlight: "Amazon, Tesla, LVMH, and discretionary spend." },
  { sector: "Comm. Services", etf: "iShares Global Comm Serv", ticker: "IXP", expenseRatio: "0.41%", highlight: "Alphabet, Meta, Netflix." },
  { sector: "Industrials", etf: "iShares Global Industrials", ticker: "EXI", expenseRatio: "0.41%", highlight: "Transportation, machinery, and aerospace." },
  { sector: "Consumer Defensive", etf: "iShares Global Cons Staples", ticker: "KXI", expenseRatio: "0.41%", highlight: "Nestle, P&G, Pepsi, lower volatility staples." },
  { sector: "Energy", etf: "iShares Global Energy", ticker: "IXC", expenseRatio: "0.41%", highlight: "Exxon Mobil, Shell, Chevron." },
  { sector: "Basic Materials", etf: "iShares Global Metals & Mining", ticker: "PICK", expenseRatio: "0.39%", highlight: "Global mining and upstream materials." },
  { sector: "Utilities", etf: "iShares Global Utilities", ticker: "JXI", expenseRatio: "0.41%", highlight: "Power, water, clean energy, and yield." },
  { sector: "Real Estate", etf: "iShares Global REIT", ticker: "REET", expenseRatio: "0.14%", highlight: "Global REITs and commercial property." },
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
]

export const TRAILING_STOP_LEVELS = [5, 10, 15] as const
