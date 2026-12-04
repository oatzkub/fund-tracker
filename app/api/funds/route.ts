import { NextResponse } from "next/server"
import { generateMockReturns } from "@/lib/utils"
import { CATEGORIES, FUND_MAPPINGS, type MorningstarCategory } from "@/lib/fund-categories"
import { calculateMonthlyReturns, type NavData } from "@/lib/sec-api"
import { fetchWithRetry } from "@/lib/fetch-retry"

export const revalidate = 3600 // 1 hour

// ---------------------------------------------------------------------------
// /api/funds is Yahoo-ETF based (since Dec 2026, user decision).
// Thai mutual-fund NAV was dropped: the SEC Open API is subscription-key
// gated (/v2/fund/... returns 401 without a key, legacy FundFactsheet
// /dailynav returns 404) and the user chose not to sign up for a key.
// Each Morningstar category is therefore represented by a liquid US-listed
// ETF whose monthly Yahoo Finance closes drive the monthly returns.
// REIT-TH has no liquid Thai-REIT ETF on Yahoo, so REET (global REIT) is
// used as an explicit proxy - see ETF_MAP below, it is labelled as such
// in the response (proxy: true) and must not be presented as Thai.
// ---------------------------------------------------------------------------

interface EtfMapping {
  ticker: string
  name: string
  /** True when the ETF is a proxy for the category, not a direct match. */
  proxy?: boolean
  proxyNote?: string
}

const ETF_MAP: Partial<Record<MorningstarCategory, EtfMapping>> = {
  "EQ-TH":    { ticker: "THD",  name: "iShares MSCI Thailand ETF" },
  "EQ-US":    { ticker: "VOO",  name: "Vanguard S&P 500 ETF" },
  "EQ-TECH":  { ticker: "IXN",  name: "iShares Global Tech ETF" },
  "EQ-GLOB":  { ticker: "VT",   name: "Vanguard Total World Stock ETF" },
  "EQ-CHINA": { ticker: "MCHI", name: "iShares MSCI China ETF" },
  "EQ-ASIA":  { ticker: "AAXJ", name: "iShares MSCI Asia ex Japan ETF" },
  "GOLD":     { ticker: "GLDM", name: "SPDR Gold MiniShares Trust" },
  "REIT-TH":  {
    ticker: "REET",
    name: "iShares Global REIT ETF",
    proxy: true,
    proxyNote: "Global REIT proxy - no liquid Thai-REIT ETF exists on Yahoo",
  },
  // Not in the 8 main sectors: add a mapping here only after verifying the
  // ticker live on Yahoo (query1.finance.yahoo.com/v8/finance/chart/{ticker}).
  "EQ-HEALTH": { ticker: "IXJ", name: "iShares Global Healthcare ETF" },
  "EQ-ENERGY": { ticker: "IXC", name: "iShares Global Energy ETF" },
  "EQ-FIN":    { ticker: "IXG", name: "iShares Global Financials ETF" },
  "REIT-GLOB": { ticker: "REET", name: "iShares Global REIT ETF" },
}

// Sector seeds for mock fallback only (used when Yahoo fails for a sector)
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
  source: "yahoo" | "mock"
  fundSymbol?: string
  etfTicker: string
  etfName: string
  /** True when etfTicker is a proxy for the category, not a direct match. */
  proxy?: boolean
  proxyNote?: string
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

// Fetch monthly closes for an ETF from Yahoo Finance and shape them as
// NavData so the shared calculateMonthlyReturns (last close per YYYY-MM)
// can be reused unchanged. Same chart endpoint as /api/ath.
async function fetchYahooMonthlyCloses(ticker: string): Promise<NavData[]> {
  try {
    // Up to 3 attempts on 5xx/429/network errors so one Yahoo blip does
    // not drop a sector to mock data.
    const res = await fetchWithRetry(
      `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1mo&range=5y`,
      { next: { revalidate: 3600 } }
    )
    if (!res.ok) return []
    const data = await res.json()
    const result = data?.chart?.result?.[0]
    const timestamps: number[] = result?.timestamp ?? []
    const closes: (number | null)[] = result?.indicators?.quote?.[0]?.close ?? []
    const nav: NavData[] = []
    for (let i = 0; i < timestamps.length; i++) {
      const close = closes[i]
      if (!close || close <= 0) continue
      nav.push({
        date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
        nav: close,
        valuePD: 0,
      })
    }
    return nav
  } catch {
    return []
  }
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

  // Live price source per sector is its Yahoo ETF; mock is per-sector
  // fallback only when Yahoo returns too little data for that sector.
  const sectorData: SectorData[] = await Promise.all(
    mainSectors.map(async (catId) => {
      const cat = CATEGORIES[catId]
      const etf = ETF_MAP[catId]
      // Former Thai representative fund, kept for reference/back-compat only.
      // It is NOT the price source anymore - etfTicker is.
      const fundSymbol = FUND_MAPPINGS.find((f) => f.category === catId)?.symbol
      let returns: { yearMonth: string; returnPct: number }[] = []
      let source: "yahoo" | "mock" = "mock"

      if (etf) {
        const closes = await fetchYahooMonthlyCloses(etf.ticker)
        const realReturns = calculateMonthlyReturns(closes).slice(-months)
        if (realReturns.length >= 1) {
          returns = realReturns
          source = "yahoo"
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
        etfTicker: etf?.ticker ?? "",
        etfName: etf?.name ?? "",
        proxy: etf?.proxy ?? false,
        proxyNote: etf?.proxyNote,
      }
    })
  )

  // Rank by last month return
  const sorted = [...sectorData].sort((a, b) => b.lastMonthReturn - a.lastMonthReturn)
  sorted.forEach((s, i) => { s.rank = i + 1 })

  // Detect which 2 sectors tend to follow the top sector
  const correlations = computeLeaderFollower(sectorData)

  // Visible failure state: the Funds page shows these instead of
  // silently presenting mock data as live.
  const mockSectors = sectorData.filter((s) => s.source === "mock")
  const warnings: string[] = mockSectors.length > 0
    ? [`Yahoo Finance unavailable for ${mockSectors.map((s) => s.etfTicker || s.categoryId).join(", ")} - showing mock data for those sectors`]
    : []

  return NextResponse.json({
    sectors: sorted,
    correlations,
    months,
    warnings,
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
