import type { Metadata } from "next"
import Link from "next/link"
import "./globals.css"

export const metadata: Metadata = {
  title: "FundRadar — Sector Rotation & Crypto Tracker",
  description: "Track Morningstar sector rotation, DCA backtest, and crypto trailing stops",
}

const NAV_LINKS = [
  { href: "/",          label: "Dashboard",      icon: "◈" },
  { href: "/sectors",   label: "Sector Rotation",icon: "◍" },
  { href: "/backtest",  label: "DCA Backtest",   icon: "◎" },
  { href: "/crypto",    label: "Crypto Stop",    icon: "◉" },
]

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className="dark">
      <body className="grid-bg">
        {/* Sidebar */}
        <div className="flex min-h-screen">
          <aside className="fixed left-0 top-0 h-screen w-56 bg-bg-card border-r border-bg-border flex flex-col z-50">
            {/* Logo */}
            <div className="p-5 border-b border-bg-border">
              <div className="font-display text-xl font-bold text-text-primary tracking-tight">
                Fund<span className="text-accent-green">Radar</span>
              </div>
              <div className="text-[10px] text-text-muted mt-0.5 font-mono uppercase tracking-widest">
                Sector Intelligence
              </div>
            </div>

            {/* Nav */}
            <nav className="flex-1 p-3 space-y-1">
              {NAV_LINKS.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-all group"
                >
                  <span className="text-base group-hover:text-accent-green transition-colors">
                    {link.icon}
                  </span>
                  <span className="text-sm font-medium">{link.label}</span>
                </Link>
              ))}
            </nav>

            {/* Footer */}
            <div className="p-4 border-t border-bg-border">
              <div className="text-[10px] text-text-muted font-mono">
                Data: SEC TH + CoinGecko
              </div>
              <div className="text-[10px] text-text-muted font-mono mt-1">
                Not financial advice
              </div>
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1 ml-56 min-h-screen">
            <div className="p-6 animate-fade-in">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  )
}
