"use client"

import { useEffect, useState } from "react"

// US market (NYSE) regular session: Mon-Fri 09:30-16:00 America/New_York.
// US holidays are NOT modelled here - on a holiday the badge may say the
// market is open when it is actually closed, so the label says so.
export function getUsMarketStatus(now: Date): { open: boolean; label: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  const weekday = get("weekday")
  const minutes = Number(get("hour")) * 60 + Number(get("minute"))
  const isWeekday = !["Sat", "Sun"].includes(weekday)
  const open = isWeekday && minutes >= 9 * 60 + 30 && minutes < 16 * 60
  return {
    open,
    label: open
      ? "US market OPEN"
      : isWeekday
        ? "US market CLOSED (opens 09:30 ET)"
        : "US market CLOSED (weekend)",
  }
}

function formatBangkok(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now)
}

/** Visible market-status line: Bangkok time + US market open/closed.
 *  ETF/stock prices only move during the US session, so this explains why
 *  they look frozen overnight in Thailand. Crypto trades 24/7. */
export default function MarketStatus({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  if (!now) {
    return (
      <span className="rounded-full border border-bg-border bg-bg-base px-2 py-1 font-mono text-xs text-text-muted">
        Bangkok time …
      </span>
    )
  }

  const { open, label } = getUsMarketStatus(now)
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-2 rounded-full border px-2 py-1 font-mono text-xs ${
        open
          ? "border-accent-green/30 bg-accent-green/10 text-text-primary"
          : "border-bg-border bg-bg-base text-text-muted"
      }`}
      title="US market hours are Mon-Fri 09:30-16:00 ET. US holidays are not modelled, so the status is approximate on holidays. ETF/stock prices only move while the US market is open; crypto trades 24/7."
    >
      <span className={`h-2 w-2 rounded-full ${open ? "bg-accent-green" : "bg-accent-amber"}`} />
      <span>{label}</span>
      <span>·</span>
      <span>Bangkok {formatBangkok(now)}</span>
      {!compact && <span className="text-text-muted">· US holidays approx.</span>}
    </span>
  )
}
