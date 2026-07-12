interface PricePoint {
  adjustedClose?: number
  close?: number
  price?: number
}

function getClose(point: PricePoint | null | undefined): number {
  if (!point || typeof point !== "object") return 0
  if (typeof point.adjustedClose === "number") return point.adjustedClose
  if (typeof point.close === "number") return point.close
  if (typeof point.price === "number") return point.price
  return 0
}

export function returnOverWeeks(series: PricePoint[] | null | undefined, weeksBack: number): number {
  if (!Array.isArray(series) || series.length <= weeksBack) return 0

  const latest = getClose(series[0])
  const past = getClose(series[Math.min(weeksBack, series.length - 1)])
  if (latest <= 0 || past <= 0) return 0

  return ((latest - past) / past) * 100
}

export function calculateMomentumRaw(series: PricePoint[] | null | undefined): number {
  const r4 = returnOverWeeks(series, 4)
  const r13 = returnOverWeeks(series, 13)
  const r26 = returnOverWeeks(series, 26)
  const r52 = returnOverWeeks(series, 52)
  return r4 * 0.4 + r13 * 0.3 + r26 * 0.2 + r52 * 0.1
}

interface RotationItem {
  rawScore: number
  rotationScore?: number
  [key: string]: any
}

export function normalizeRotationScores<T extends RotationItem>(items: T[] | null | undefined): (T & { rotationScore: number })[] {
  if (!Array.isArray(items) || items.length === 0) return []

  const rawScores = items.map((item) => item.rawScore)
  const min = Math.min(...rawScores)
  const max = Math.max(...rawScores)

  if (Math.abs(max - min) < 1e-9) {
    return items.map((item) => ({ ...item, rotationScore: 50 }))
  }

  return items.map((item) => ({
    ...item,
    rotationScore: Math.round(((item.rawScore - min) / (max - min)) * 100),
  }))
}

export function estimateLeadMonths(role: string, score: number): number {
  const base = role === "leader" ? 6 : role === "follower" ? 4 : 3
  const scoreAdjust = Math.round((score - 50) / 15)
  return Math.max(2, Math.min(8, base + scoreAdjust))
}

export function estimateCountdownMonths(index: number, leaderScore: number, followerScore: number): number {
  const scoreGap = Math.max(0, leaderScore - followerScore)
  const base = index + 1
  return Math.max(1, Math.min(6, base + Math.round(scoreGap / 8)))
}

export function progressPercent(current: number, total: number): number {
  return total <= 0 ? 0 : Math.min(100, Math.max(0, (current / total) * 100))
}
