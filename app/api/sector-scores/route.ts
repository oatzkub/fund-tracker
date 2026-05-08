import { NextResponse } from "next/server"
import {
  GLOBAL_SECTORS,
  estimateCountdownMonths,
  estimateLeadMonths,
  validateGlobalSectors,
} from "@/lib/dashboard-data"
import {
  calculateMomentumRaw,
  normalizeRotationScores,
} from "@/lib/rotation-logic"

validateGlobalSectors()

type WeeklyPoint = {
  date: string
  adjustedClose: number
}

type SectorScoreResponseItem = {
  sector: string
  etf: string
  ticker: string
  expenseRatio: string
  highlight: string
  role: "leader" | "follower" | "defensive"
  style: "growth" | "cyclical" | "defensive" | "income"
  rawScore: number
  rotationScore: number
  leadMonths: number
  countdownMonths: number
  source: "alphavantage" | "fallback"
  historyPoints: number
}

type RangeKey = "6m" | "1y" | "2y"

const RANGE_TO_WEEKS: Record<RangeKey, number> = {
  "6m": 26,
  "1y": 52,
  "2y": 104,
}

const FALLBACK_RAW: Record<SectorScoreResponseItem["role"], number> = {
  leader: 3,
  follower: 2,
  defensive: 1,
}

const STYLE_BONUS: Record<SectorScoreResponseItem["style"], number> = {
  growth: 1,
  cyclical: 0.8,
  defensive: 0.5,
  income: 0.3,
}

function isAlphaVantageRateLimit(payload: Record<string, unknown>) {
  return typeof payload["Note"] === "string" || typeof payload["Information"] === "string" || typeof payload["Error Message"] === "string"
}

async function fetchWeeklyAdjusted(symbol: string): Promise<WeeklyPoint[] | null> {
  const apiKey = process.env.ALPHAVANTAGE_API_KEY
  if (!apiKey) return null

  const url = new URL("https://www.alphavantage.co/query")
  url.searchParams.set("function", "TIME_SERIES_WEEKLY_ADJUSTED")
  url.searchParams.set("symbol", symbol)
  url.searchParams.set("apikey", apiKey)

  const response = await fetch(url, { next: { revalidate: 86_400 } })
  if (!response.ok) return null

  const payload = (await response.json()) as Record<string, unknown>
  if (isAlphaVantageRateLimit(payload)) return null

  const series = payload["Weekly Adjusted Time Series"]
  if (!series || typeof series !== "object") return null

  const entries = Object.entries(series as Record<string, Record<string, string>>)
    .map(([date, values]) => ({
      date,
      adjustedClose: Number.parseFloat(values["5. adjusted close"] ?? values["4. close"] ?? "0"),
    }))
    .filter((point) => Number.isFinite(point.adjustedClose) && point.adjustedClose > 0)
    .sort((a, b) => b.date.localeCompare(a.date))

  return entries.length > 0 ? entries : null
}

function fallbackRawScore(item: (typeof GLOBAL_SECTORS)[number]) {
  return FALLBACK_RAW[item.role] + STYLE_BONUS[item.style]
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const range = (url.searchParams.get("range") as RangeKey) || "1y"
    const lookbackWeeks = RANGE_TO_WEEKS[range] ?? RANGE_TO_WEEKS["1y"]

    const histories = await Promise.all(
      GLOBAL_SECTORS.map(async (item) => ({
        ...item,
        history: await fetchWeeklyAdjusted(item.ticker),
      })),
    )

    const hasLiveData = histories.some((item) => item.history && item.history.length > 0)

    const rawItems = histories.map((item) => ({
      ...item,
      rawScore: item.history ? calculateMomentumRaw(item.history.slice(0, lookbackWeeks)) : fallbackRawScore(item),
      historyPoints: item.history ? Math.min(item.history.length, lookbackWeeks) : 0,
    }))

    const normalized = normalizeRotationScores(rawItems)
    const sorted = [...normalized].sort((a, b) => b.rotationScore - a.rotationScore)
    const leader = sorted[0]

    const sectors: SectorScoreResponseItem[] = sorted.map((item, index) => ({
      sector: item.sector,
      etf: item.etf,
      ticker: item.ticker,
      expenseRatio: item.expenseRatio,
      highlight: item.highlight,
      role: item.role,
      style: item.style,
      rawScore: item.rawScore,
      rotationScore: item.rotationScore,
      leadMonths: estimateLeadMonths(item.role, item.rotationScore),
      countdownMonths: leader ? estimateCountdownMonths(index, leader.rotationScore, item.rotationScore) : index + 1,
      source: hasLiveData && item.history ? "alphavantage" : "fallback",
      historyPoints: item.historyPoints,
    }))

    return NextResponse.json({
      sectors,
      source: hasLiveData ? "alphavantage" : "fallback",
      range,
      lookbackWeeks,
      updatedAt: new Date().toISOString(),
      note: hasLiveData
        ? "Scores are derived from weekly adjusted historical ETF data."
        : "Historical data is unavailable, so the page is using a fallback heuristic until ALPHAVANTAGE_API_KEY is configured.",
    })
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to compute sector scores",
      },
      { status: 500 },
    )
  }
}
