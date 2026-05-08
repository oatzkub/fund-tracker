import type { Metadata } from "next"
import Link from "next/link"
import Script from "next/script"
import type { ReactNode } from "react"
import ThemeToggle from "@/components/theme-toggle"
import "./globals.css"

export const metadata: Metadata = {
  title: "FundRadar - Sector Rotation & Crypto Tracker",
  description: "Track sector rotation and crypto trailing stops.",
}

const NAV_LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/sectors", label: "Sectors" },
  { href: "/crypto", label: "Crypto" },
]

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="grid-bg">
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var k='fundradar-theme';var t=localStorage.getItem(k);if(t!=='dark'&&t!=='light'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.dataset.theme=t;document.documentElement.classList.toggle('dark',t==='dark');document.documentElement.style.colorScheme=t;}catch(e){}})();`,
          }}
        />
        <div className="flex min-h-screen flex-col md:flex-row">
          <aside className="relative z-50 flex w-full flex-col border-b border-bg-border bg-bg-card md:fixed md:left-0 md:top-0 md:h-screen md:w-56 md:border-b-0 md:border-r">
            <div className="border-b border-bg-border p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-display text-xl font-bold tracking-tight text-text-primary">
                    Fund<span className="text-accent-green">Radar</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-text-muted">
                    Sector intelligence
                  </div>
                </div>
                <ThemeToggle />
              </div>
            </div>

            <nav className="flex flex-wrap gap-1 p-3 md:block md:space-y-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-text-secondary transition-all hover:bg-bg-hover hover:text-text-primary md:w-auto"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-bg-border text-[10px] font-mono text-text-muted">
                    {link.label.slice(0, 1)}
                  </span>
                  <span className="text-sm font-medium">{link.label}</span>
                </Link>
              ))}
            </nav>

            <div className="border-t border-bg-border p-4">
              <div className="font-mono text-[10px] text-text-muted">Data: SEC TH + CoinGecko</div>
              <div className="mt-1 font-mono text-[10px] text-text-muted">Not financial advice</div>
            </div>
          </aside>

          <main className="min-h-screen flex-1 md:ml-56">
            <div className="p-4 md:p-6 animate-fade-in">{children}</div>
          </main>
        </div>
      </body>
    </html>
  )
}
