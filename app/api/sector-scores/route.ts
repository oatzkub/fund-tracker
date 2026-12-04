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
import { fetchWithRetry } from "@/lib/fetch-retry"

validateGlobalSectors()

type WeeklyPoint = {
  date: string
  adjustedClose: number
}

type MonthlyLeaderPoint = {
  month: string
  sector: string
  ticker: string
  role: "leader" | "follower" | "defensive"
  returnPct: number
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
  source: "alphavantage" | "yahoo" | "fallback"
  historyPoints: number
}

type RequestSource = "temporary" | "env" | "yahoo" | "fallback"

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

async function fetchWeeklyAdjusted(symbol: string, requestApiKey?: string | null): Promise<WeeklyPoint[] | null> {
  const apiKey = requestApiKey || process.env.ALPHAVANTAGE_API_KEY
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

// Yahoo Finance weekly closes (no API key needed). Returns newest-first,
// matching the Alpha Vantage series order expected by calculateMomentumRaw.
async function fetchYahooWeekly(symbol: string): Promise<WeeklyPoint[] | null> {
  try {
    // Up to 3 attempts on 5xx/429/network errors so one Yahoo blip does
    // not drop a sector to the static fallback score.
    const res = await fetchWithRetry(
      `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1wk&range=2y`,
      { next: { revalidate: 3600 } }
    )
    if (!res.ok) return null
    const data = await res.json() as { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } }
    const result = data?.chart?.result?.[0]
    const timestamps = result?.timestamp ?? []
    const closes = result?.indicators?.quote?.[0]?.close ?? []
    const points = timestamps
      .map((t, i) => ({
        date: new Date(t * 1000).toISOString().slice(0, 10),
        adjustedClose: closes[i] ?? 0,
      }))
      .filter((point) => Number.isFinite(point.adjustedClose) && point.adjustedClose > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
    return points.length > 0 ? points : null
  } catch {
    return null
  }
}

function toMonthlySeries(history: WeeklyPoint[]) {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date))
  const byMonth = new Map<string, WeeklyPoint>()

  for (const point of sorted) {
    byMonth.set(point.date.slice(0, 7), point)
  }

  return Array.from(byMonth.entries())
    .map(([month, point]) => ({
      month,
      adjustedClose: point.adjustedClose,
    }))
    .sort((a, b) => a.month.localeCompare(b.month))
}

function calculateTrailingReturn(series: Array<{ month: string; adjustedClose: number }>, monthsBack: number) {
  if (series.length <= monthsBack) return null

  const latest = series[series.length - 1]
  const past = series[series.length - 1 - monthsBack]
  if (!latest || !past || latest.adjustedClose <= 0 || past.adjustedClose <= 0) return null

  return ((latest.adjustedClose - past.adjustedClose) / past.adjustedClose) * 100
}

function buildMonthlyLeaderTimeline(histories: Array<(typeof GLOBAL_SECTORS)[number] & { history: WeeklyPoint[] | null }>) {
  const monthlyBySector = histories.map((item) => {
    const monthly = toMonthlySeries(item.history ?? [])
    const monthIndex = new Map(monthly.map((point, index) => [point.month, index]))

    return {
      ...item,
      monthly,
      monthIndex,
    }
  })

  const allMonths = Array.from(
    new Set(monthlyBySector.flatMap((item) => item.monthly.map((point) => point.month))),
  ).sort()

  const timelineMonths = allMonths.slice(-48)
  const timeline: MonthlyLeaderPoint[] = []

  for (const month of timelineMonths) {
    let best: MonthlyLeaderPoint | null = null

    for (const item of monthlyBySector) {
      const index = item.monthIndex.get(month)
      if (index === undefined || index < 12) continue

      const returnPct = calculateTrailingReturn(item.monthly.slice(0, index + 1), 12)
      if (returnPct === null) continue

      if (!best || returnPct > best.returnPct) {
        best = {
          month,
          sector: item.sector,
          ticker: item.ticker,
          role: item.role,
          returnPct,
        }
      }
    }

    if (best) timeline.push(best)
  }

  return timeline
}

function fallbackRawScore(item: (typeof GLOBAL_SECTORS)[number]) {
  return FALLBACK_RAW[item.role] + STYLE_BONUS[item.style]
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const range = (url.searchParams.get("range") as RangeKey) || "1y"
    const lookbackWeeks = RANGE_TO_WEEKS[range] ?? RANGE_TO_WEEKS["1y"]
    const requestApiKey = req.headers.get("x-alphavantage-api-key")?.trim() || null
    // Alpha Vantage is used only when a key is supplied (one-time header or env).
    // Otherwise Yahoo Finance weekly closes are the primary source - no key needed.
    const useAlphaVantage = Boolean(requestApiKey || process.env.ALPHAVANTAGE_API_KEY)

    const histories = await Promise.all(
      GLOBAL_SECTORS.map(async (item) => ({
        ...item,
        history: useAlphaVantage
          ? await fetchWeeklyAdjusted(item.ticker, requestApiKey)
          : await fetchYahooWeekly(item.ticker),
      })),
    )

    const hasLiveData = histories.some((item) => item.history && item.history.length > 0)
    const liveSource: "alphavantage" | "yahoo" = useAlphaVantage ? "alphavantage" : "yahoo"
    const requestSource: RequestSource = hasLiveData
      ? useAlphaVantage
        ? requestApiKey ? "temporary" : "env"
        : "yahoo"
      : useAlphaVantage
        ? requestApiKey ? "temporary" : "env"
        : "fallback"

    const rawItems = histories.map((item) => ({
      ...item,
      rawScore: item.history ? calculateMomentumRaw(item.history.slice(0, lookbackWeeks)) : fallbackRawScore(item),
      historyPoints: item.history ? Math.min(item.history.length, lookbackWeeks) : 0,
    }))

    const normalized = normalizeRotationScores(rawItems)
    const sorted = [...normalized].sort((a, b) => b.rotationScore - a.rotationScore)
    const leader = sorted[0]
    const timeline = hasLiveData ? buildMonthlyLeaderTimeline(histories) : []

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
      source: hasLiveData && item.history ? liveSource : "fallback",
      historyPoints: item.historyPoints,
    }))

    return NextResponse.json({
      sectors,
      source: hasLiveData ? liveSource : "fallback",
      authSource: requestSource,
      range,
      lookbackWeeks,
      updatedAt: new Date().toISOString(),
      timeline,
      note: hasLiveData
        ? requestSource === "temporary"
          ? "Scores are derived from weekly adjusted historical ETF data using a one-time request key."
          : requestSource === "env"
            ? "Scores are derived from weekly adjusted historical ETF data using the configured environment key."
            : "Scores are derived from weekly Yahoo Finance ETF history (no API key needed)."
        : requestSource === "temporary"
          ? "The one-time request key was sent, but live historical data is still unavailable right now, so the page is using fallback scores."
          : requestSource === "env"
            ? "The configured environment key was sent, but live historical data is still unavailable right now, so the page is using fallback scores."
            : "Live historical data is unavailable right now, so the page is using fallback scores.",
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
