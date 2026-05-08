import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function fmt(n: number, decimals = 2): string {
  return n.toLocaleString("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function fmtUSD(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function fmtPct(n: number, showPlus = true): string {
  const s = n.toFixed(2) + "%"
  return showPlus && n > 0 ? "+" + s : s
}

export function colorForReturn(n: number): string {
  if (n > 0) return "text-accent-green"
  if (n < 0) return "text-accent-red"
  return "text-text-secondary"
}

export function bgColorForReturn(n: number): string {
  if (n > 0) return "bg-accent-green/10 border-accent-green/30"
  if (n < 0) return "bg-accent-red/10 border-accent-red/30"
  return "bg-bg-card border-bg-border"
}

// Mock monthly return generator (for demo when SEC API fails)
export function generateMockReturns(
  seed: number,
  months: number = 24,
  bias: number = 0.5  // positive bias
): { yearMonth: string; returnPct: number }[] {
  const results = []
  const now = new Date()
  let rng = seed

  function nextRng() {
    rng = (rng * 16807 + 0) % 2147483647
    return rng / 2147483647
  }

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    const r = nextRng() * 10 - 4 + bias * 3
    results.push({ yearMonth: ym, returnPct: parseFloat(r.toFixed(2)) })
  }
  return results
}
