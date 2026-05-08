// SEC Thailand Official API
// Docs: https://api.sec.or.th/
// No API key required

const SEC_BASE = "https://api.sec.or.th/FundFactsheet/fund"

export interface NavData {
  date: string
  nav: number
  valuePD: number  // total portfolio value
}

export interface FundInfo {
  projAbbrName: string
  projNameTH: string
  projNameEN: string
  netAsset: number
  lastNav: number
  lastNavDate: string
}

// Fetch NAV history for a fund (last N months)
export async function fetchFundNAV(
  fundSymbol: string,
  months: number = 12
): Promise<NavData[]> {
  try {
    const toDate = new Date()
    const fromDate = new Date()
    fromDate.setMonth(fromDate.getMonth() - months)
    
    const from = fromDate.toISOString().split("T")[0]
    const to = toDate.toISOString().split("T")[0]
    
    const url = `${SEC_BASE}/${encodeURIComponent(fundSymbol)}/dailynav?startdate=${from}&enddate=${to}`
    const res = await fetch(url, {
      next: { revalidate: 3600 }, // cache 1 hour
      headers: { Accept: "application/json" }
    })
    
    if (!res.ok) return []
    const data = await res.json()
    
    // SEC API returns array of NAV records
    if (!Array.isArray(data)) return []
    
    return data.map((record: Record<string, unknown>) => ({
      date: String(record.navDate || record.date || ""),
      nav: Number(record.nav || 0),
      valuePD: Number(record.valuePD || 0),
    }))
  } catch {
    return []
  }
}

// ============================================================
// Sector Return Calculator
// ============================================================

export interface MonthlyReturn {
  yearMonth: string  // "2024-01"
  returnPct: number
}

export interface SectorPerformance {
  categoryId: string
  categoryNameTH: string
  categoryNameEN: string
  color: string
  monthlyReturns: MonthlyReturn[]
  avgReturn: number
  winRate: number         // % of months with positive return
  maxConsecMonths: number // longest consecutive positive streak
  currentStreak: number   // current consecutive positive months
  rank: number            // current month rank vs other sectors
}

// Calculate monthly return from NAV series
export function calculateMonthlyReturns(navData: NavData[]): MonthlyReturn[] {
  if (navData.length < 2) return []
  
  // Group by month (take last NAV of each month)
  const byMonth: Record<string, number> = {}
  for (const d of navData) {
    const ym = d.date.slice(0, 7) // "YYYY-MM"
    byMonth[ym] = d.nav // last record wins (ascending order assumed)
  }
  
  const months = Object.keys(byMonth).sort()
  const returns: MonthlyReturn[] = []
  
  for (let i = 1; i < months.length; i++) {
    const prev = byMonth[months[i - 1]]
    const curr = byMonth[months[i]]
    if (prev && prev > 0) {
      returns.push({
        yearMonth: months[i],
        returnPct: ((curr - prev) / prev) * 100
      })
    }
  }
  
  return returns
}

// Calculate sector stats from monthly returns
export function calcSectorStats(returns: MonthlyReturn[]): {
  avgReturn: number
  winRate: number
  maxConsecMonths: number
  currentStreak: number
} {
  if (returns.length === 0) {
    return { avgReturn: 0, winRate: 0, maxConsecMonths: 0, currentStreak: 0 }
  }
  
  const avg = returns.reduce((s, r) => s + r.returnPct, 0) / returns.length
  const wins = returns.filter(r => r.returnPct > 0).length
  const winRate = (wins / returns.length) * 100
  
  // Max consecutive positive months
  let maxStreak = 0
  let curStreak = 0
  for (const r of returns) {
    if (r.returnPct > 0) {
      curStreak++
      maxStreak = Math.max(maxStreak, curStreak)
    } else {
      curStreak = 0
    }
  }
  
  // Current streak (from most recent backwards)
  let currentStreak = 0
  for (let i = returns.length - 1; i >= 0; i--) {
    if (returns[i].returnPct > 0) currentStreak++
    else break
  }
  
  return { avgReturn: avg, winRate, maxConsecMonths: maxStreak, currentStreak }
}

// ============================================================
// DCA Backtest Engine
// ============================================================

export interface DCAConfig {
  monthlyAmount: number     // THB per month
  trailingStopPct: number   // % trailing stop (0 = disabled)
  leadMonths: number        // buy N months before sector switch (0 = same month)
}

export interface DCAResult {
  month: string
  topSector: string
  invested: number
  portfolioValue: number
  returnPct: number
  action: "BUY" | "HOLD" | "SELL" | "STOP"
  sectorReturn: number
}

export interface DCABacktestSummary {
  results: DCAResult[]
  totalInvested: number
  finalValue: number
  totalReturn: number
  cagr: number
  maxDrawdown: number
  winMonths: number
  totalMonths: number
  sharpeRatio: number
}

export function runDCABacktest(
  sectorReturns: Record<string, MonthlyReturn[]>,
  config: DCAConfig
): DCABacktestSummary {
  // Get all months from all sectors
  const allMonths = new Set<string>()
  for (const returns of Object.values(sectorReturns)) {
    returns.forEach(r => allMonths.add(r.yearMonth))
  }
  const months = Array.from(allMonths).sort()
  
  let totalInvested = 0
  let portfolioValue = 0
  let currentSector: string | null = null
  let localHigh = 0
  const results: DCAResult[] = []
  
  for (const month of months) {
    // Rank sectors this month
    const sectorRanking = Object.entries(sectorReturns)
      .map(([sector, returns]) => {
        const r = returns.find(r => r.yearMonth === month)
        return { sector, returnPct: r?.returnPct ?? 0 }
      })
      .sort((a, b) => b.returnPct - a.returnPct)
    
    const topSector = sectorRanking[0]?.sector ?? ""
    const sectorReturn = sectorRanking.find(s => s.sector === currentSector)?.returnPct ?? 0
    
    // Check trailing stop
    portfolioValue *= (1 + sectorReturn / 100)
    if (portfolioValue > localHigh) localHigh = portfolioValue
    
    const drawdown = localHigh > 0 ? ((portfolioValue - localHigh) / localHigh) * 100 : 0
    const stopTriggered = config.trailingStopPct > 0 && drawdown <= -config.trailingStopPct
    
    let action: DCAResult["action"] = "HOLD"
    
    if (stopTriggered) {
      action = "STOP"
      currentSector = null
      localHigh = 0
    } else if (topSector !== currentSector) {
      action = "SELL"
      currentSector = topSector
      action = "BUY"
    }
    
    // DCA buy
    totalInvested += config.monthlyAmount
    portfolioValue += config.monthlyAmount
    
    results.push({
      month,
      topSector,
      invested: totalInvested,
      portfolioValue,
      returnPct: totalInvested > 0 ? ((portfolioValue - totalInvested) / totalInvested) * 100 : 0,
      action,
      sectorReturn
    })
  }
  
  // Calculate CAGR
  const years = months.length / 12
  const cagr = years > 0
    ? (Math.pow(portfolioValue / Math.max(totalInvested, 1), 1 / years) - 1) * 100
    : 0
  
  // Max drawdown
  let peak = 0
  let maxDrawdown = 0
  for (const r of results) {
    if (r.portfolioValue > peak) peak = r.portfolioValue
    const dd = peak > 0 ? ((r.portfolioValue - peak) / peak) * 100 : 0
    if (dd < maxDrawdown) maxDrawdown = dd
  }
  
  const winMonths = results.filter(r => r.sectorReturn > 0).length
  
  return {
    results,
    totalInvested,
    finalValue: portfolioValue,
    totalReturn: totalInvested > 0 ? ((portfolioValue - totalInvested) / totalInvested) * 100 : 0,
    cagr,
    maxDrawdown,
    winMonths,
    totalMonths: months.length,
    sharpeRatio: 0 // simplified
  }
}
