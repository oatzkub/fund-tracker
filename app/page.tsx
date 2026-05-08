import Link from "next/link"
import { GLOBAL_SECTORS, ROTATION_CYCLES, TRAILING_STOP_LEVELS } from "@/lib/dashboard-data"

export default function DashboardPage() {
  return (
    <div className="max-w-7xl space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-bg-border bg-gradient-to-br from-bg-card via-bg-card to-bg-base p-8 md:p-10">
        <div className="absolute inset-0 bg-grid-pattern opacity-40" />
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent-blue/10 blur-3xl" />
        <div className="absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-accent-green/10 blur-3xl" />

        <div className="relative space-y-6">
          <div className="inline-flex rounded-full border border-bg-border bg-bg-base/80 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.25em] text-text-muted">
            Global sector funds + rotation logic
          </div>

          <div className="max-w-3xl space-y-4">
            <h1 className="font-display text-4xl font-bold leading-tight text-text-primary md:text-5xl">
              Global Sector Index Funds
              <span className="block text-accent-green">Non-Thai ETF watchlist</span>
            </h1>
            <p className="text-sm leading-7 text-text-secondary md:text-base">
              This dashboard collects top global sector ETFs, sector rotation logic, and crypto trailing stop rules
              in one place. It is designed as a practical reference for research and portfolio timing.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
              <div className="text-xs uppercase tracking-widest text-text-muted">Universe</div>
              <div className="mt-2 font-display text-2xl font-bold text-text-primary">11 Sectors</div>
            </div>
            <div className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
              <div className="text-xs uppercase tracking-widest text-text-muted">Use case</div>
              <div className="mt-2 font-display text-2xl font-bold text-text-primary">Rotation + DCA</div>
            </div>
            <div className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
              <div className="text-xs uppercase tracking-widest text-text-muted">Crypto</div>
              <div className="mt-2 font-display text-2xl font-bold text-text-primary">Trailing Stop</div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-text-primary">Global Sector ETFs</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Recommended global ETFs for each Morningstar-style sector
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-bg-border bg-bg-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-bg-border text-xs uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-4 py-3">Sector</th>
                  <th className="px-4 py-3">ETF</th>
                  <th className="px-4 py-3">Ticker</th>
                  <th className="px-4 py-3">Expense Ratio</th>
                  <th className="px-4 py-3">Key point</th>
                </tr>
              </thead>
              <tbody>
                {GLOBAL_SECTORS.map((item) => (
                  <tr key={item.ticker} className="border-b border-bg-border/70 last:border-0">
                    <td className="px-4 py-4 font-medium text-text-primary">{item.sector}</td>
                    <td className="px-4 py-4 text-text-secondary">{item.etf}</td>
                    <td className="px-4 py-4 font-mono text-accent-blue">{item.ticker}</td>
                    <td className="px-4 py-4 font-mono text-accent-green">{item.expenseRatio}</td>
                    <td className="px-4 py-4 text-text-secondary">{item.highlight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-bg-border bg-bg-card p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-text-primary">Sector Rotation Logic</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Common leader-follower patterns in the global market cycle
              </p>
            </div>
            <Link href="/sectors" className="text-xs font-mono text-accent-green hover:underline">
              Open sector dashboard
            </Link>
          </div>

          <div className="mt-6 space-y-4">
            {ROTATION_CYCLES.map((cycle) => (
              <div key={cycle.lead} className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
                <div className="text-sm font-semibold text-text-primary">
                  {cycle.lead} leads -&gt; {cycle.follow}
                </div>
                <p className="mt-2 text-sm leading-6 text-text-secondary">{cycle.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-bg-border bg-bg-card p-6">
          <h2 className="font-display text-2xl font-bold text-text-primary">DCA vs Momentum</h2>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            DCA is more stable for the long run. Momentum can outperform when sector rotation is strong, but it also
            accepts shorter and deeper drawdowns when the cycle turns faster than expected.
          </p>
          <div className="mt-5 rounded-2xl border border-accent-amber/25 bg-accent-amber/10 p-4">
            <div className="text-xs uppercase tracking-widest text-accent-amber">Takeaway</div>
            <div className="mt-2 text-sm leading-6 text-text-primary">
              Use DCA when you want simplicity. Use momentum when you want to actively follow the rotation.
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-bg-border bg-bg-card p-6">
          <h2 className="font-display text-2xl font-bold text-text-primary">Trailing Stop 5/10/15%</h2>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Use the local high and a trailing percentage to define a dynamic stop price.
          </p>
          <div className="mt-4 rounded-2xl border border-bg-border bg-bg-base p-4 font-mono text-sm text-text-primary">
            StopPrice = LocalHigh * (1 - TrailingPercentage / 100)
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {TRAILING_STOP_LEVELS.map((level) => (
              <div key={level} className="rounded-2xl border border-bg-border bg-bg-base/70 p-4">
                <div className="text-xs uppercase tracking-widest text-text-muted">{level}% stop</div>
                <div className="mt-2 text-sm text-text-secondary">
                  Raise the stop as the high improves, then exit when price falls through the threshold.
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-bg-border bg-bg-card p-6">
          <h2 className="font-display text-2xl font-bold text-text-primary">Web Flow</h2>
          <div className="mt-5 space-y-4">
            {[
              "Fetch: pull BTC, ETH, SOL, and BNB prices from the Binance public API.",
              "Compare: if current price sets a new local high, update the local high immediately.",
              "Trigger: if current price falls below stop price, mark the position as SELL / EXIT.",
            ].map((step, index) => (
              <div key={step} className="flex gap-4 rounded-2xl border border-bg-border bg-bg-base/70 p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent-blue/30 bg-accent-blue/10 font-mono text-xs text-accent-blue">
                  {index + 1}
                </div>
                <div className="text-sm leading-6 text-text-secondary">{step}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Link href="/sectors" className="rounded-2xl border border-bg-border bg-bg-card p-5 transition-colors hover:border-accent-green/40 hover:bg-bg-hover">
          <div className="text-xs uppercase tracking-widest text-text-muted">01</div>
          <div className="mt-2 font-semibold text-text-primary">Sector Rotation</div>
          <p className="mt-1 text-sm text-text-secondary">Review monthly sector performance and ranking.</p>
        </Link>
        <Link href="/backtest" className="rounded-2xl border border-bg-border bg-bg-card p-5 transition-colors hover:border-accent-amber/40 hover:bg-bg-hover">
          <div className="text-xs uppercase tracking-widest text-text-muted">02</div>
          <div className="mt-2 font-semibold text-text-primary">DCA Backtest</div>
          <p className="mt-1 text-sm text-text-secondary">Simulate DCA and sector rotation outcomes.</p>
        </Link>
        <Link href="/crypto" className="rounded-2xl border border-bg-border bg-bg-card p-5 transition-colors hover:border-accent-blue/40 hover:bg-bg-hover">
          <div className="text-xs uppercase tracking-widest text-text-muted">03</div>
          <div className="mt-2 font-semibold text-text-primary">Trailing Stop</div>
          <p className="mt-1 text-sm text-text-secondary">Track BTC, ETH, SOL, and BNB stop levels.</p>
        </Link>
      </section>
    </div>
  )
}
