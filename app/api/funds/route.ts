import { NextResponse } from "next/server"
import { generateMockReturns } from "@/lib/utils"
import { CATEGORIES, FUND_MAPPINGS, type MorningstarCategory } from "@/lib/fund-categories"
import { calculateMonthlyReturns, fetchFundNAV } from "@/lib/sec-api"

export const revalidate = 3600 // 1 hour

// Sector seeds for consistent mock data
const SECTOR_SEEDS: Record<MorningstarCategory, { seed: number; bias: number }> = {
  "EQ-TH":     { seed: 111, bias: 0.2 },
  "EQ-GLOB":   { seed: 222, bias: 0.5 },
  "EQ-ASIA":   { seed: 333, bias: 0.3 },
  "EQ-US":     { seed: 444, bias: 0.8 },
  "EQ-CHINA":  { seed: 555, bias: -0.2 },
  "EQ-TECH":   { seed: 666, bias: 1.0 },
  "EQ-HEALTH": { seed: 777, bias: 0.6 },
  "EQ-ENERGY": { seed: 888, bias: 0.1 },
  "EQ-FIN":    { seed: 999, bias: 0.4 },
  "FI-TH":     { seed: 101, bias: 0.15 },
  "FI-GLOB":   { seed: 202, bias: 0.2 },
  "MONEY-MKT": { seed: 303, bias: 0.05 },
  "MIXED":     { seed: 404, bias: 0.35 },
  "GOLD":      { seed: 505, bias: 0.3 },
  "REIT-TH":   { seed: 606, bias: 0.1 },
  "REIT-GLOB": { seed: 707, bias: 0.25 },
  "COMMODITY": { seed: 808, bias: 0.0 },
  "ALT":       { seed: 909, bias: 0.4 },
}

export interface SectorData {
  categoryId: MorningstarCategory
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
  source: "sec" | "mock"
  fundSymbol?: string
}

function calcStats(returns: { yearMonth: string; returnPct: number }[]) {
  if (!returns.length) return { avg: 0, winRate: 0, maxStreak: 0, curStreak: 0 }
  const avg = returns.reduce((s, r) => s + r.returnPct, 0) / returns.length
  const wins = returns.filter(r => r.returnPct > 0).length
  const winRate = (wins / returns.length) * 100
  let maxStreak = 0, cur = 0
  for (const r of returns) {
    if (r.returnPct > 0) { cur++; if (cur > maxStreak) maxStreak = cur }
    else cur = 0
  }
  let curStreak = 0
  for (let i = returns.length - 1; i >= 0; i--) {
    if (returns[i].returnPct > 0) curStreak++
    else break
  }
  return { avg, winRate, maxStreak, curStreak }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const requestedMonths = Number.parseInt(searchParams.get("months") || "24", 10)
  const months = Number.isFinite(requestedMonths) ? Math.min(Math.max(requestedMonths, 1), 36) : 24

  // Main sectors to display (top 8 most used)
  const mainSectors: MorningstarCategory[] = [
    "EQ-TH", "EQ-US", "EQ-TECH", "EQ-GLOB",
    "EQ-CHINA", "EQ-ASIA", "GOLD", "REIT-TH"
  ]

  // Representative fund per category (first mapping) - real SEC NAV when available.
  const sectorData: SectorData[] = await Promise.all(
    mainSectors.map(async (catId) => {
      const cat = CATEGORIES[catId]
      const fundSymbol = FUND_MAPPINGS.find((f) => f.category === catId)?.symbol
      let returns: { yearMonth: string; returnPct: number }[] = []
      let source: "sec" | "mock" = "mock"

      if (fundSymbol) {
        // Fetch one extra month so monthly returns cover the requested window.
        const nav = await fetchFundNAV(fundSymbol, months + 1)
        const realReturns = calculateMonthlyReturns(nav).slice(-months)
        if (realReturns.length >= 1) {
          returns = realReturns
          source = "sec"
        }
      }

      if (source === "mock") {
        const { seed, bias } = SECTOR_SEEDS[catId]
        returns = generateMockReturns(seed, months, bias)
      }

      const stats = calcStats(returns)
      return {
        categoryId: catId,
        categoryNameTH: cat.nameTH,
        categoryNameEN: cat.nameEN,
        color: cat.color,
        icon: cat.icon,
        monthlyReturns: returns,
        avgReturn: parseFloat(stats.avg.toFixed(2)),
        winRate: parseFloat(stats.winRate.toFixed(1)),
        maxConsecMonths: stats.maxStreak,
        currentStreak: stats.curStreak,
        lastMonthReturn: returns[returns.length - 1]?.returnPct ?? 0,
        rank: 0,
        source,
        fundSymbol,
      }
    })
  )

  // Rank by last month return
  const sorted = [...sectorData].sort((a, b) => b.lastMonthReturn - a.lastMonthReturn)
  sorted.forEach((s, i) => { s.rank = i + 1 })

  // Detect which 2 sectors tend to follow the top sector
  const correlations = computeLeaderFollower(sectorData)

  return NextResponse.json({
    sectors: sorted,
    correlations,
    months,
    updatedAt: new Date().toISOString()
  })
}

// Simple correlation: find sectors that tend to go positive 1 month after the leader
function computeLeaderFollower(
  sectors: SectorData[]
): { follower: string; correlation: number; avgDelay: number }[] {
  const top = sectors.find(s => s.rank === 1)
  if (!top) return []

  const results: { follower: string; correlation: number; avgDelay: number }[] = []

  for (const other of sectors) {
    if (other.categoryId === top.categoryId) continue
    
    let matches = 0
    const n = Math.min(top.monthlyReturns.length - 1, other.monthlyReturns.length - 1)
    for (let i = 0; i < n; i++) {
      const topPos = top.monthlyReturns[i].returnPct > 0
      const otherNextPos = other.monthlyReturns[i + 1]?.returnPct > 0
      if (topPos && otherNextPos) matches++
    }
    
    const corr = n > 0 ? (matches / n) * 100 : 0
    results.push({
      follower: other.categoryNameEN,
      correlation: parseFloat(corr.toFixed(1)),
      avgDelay: 1
    })
  }

  return results
    .sort((a, b) => b.correlation - a.correlation)
    .slice(0, 2)
}
