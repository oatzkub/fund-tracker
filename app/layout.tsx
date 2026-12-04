import type { Metadata } from "next"
import Link from "next/link"
import Script from "next/script"
import type { ReactNode } from "react"
import ThemeToggle from "@/components/theme-toggle"
import "./globals.css"

export const metadata: Metadata = {
  title: "FundRadar - Accumulation Radar & Rotation",
  description: "Global sector ETFs, crypto & gold ATH tracker with Fibonacci levels and sector rotation mindmap.",
}

const NAV = [
  { href: "/", label: "Accumulate", icon: "🎯" },
  { href: "/funds", label: "Funds", icon: "📊" },
  { href: "/crypto", label: "Crypto", icon: "₿" },
  { href: "/rotation", label: "Rotation", icon: "🔄" },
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
        <div className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-5">
          <header className="flex items-center justify-between border-b border-bg-border pb-4">
            <div className="flex items-center gap-4">
              <Link href="/" className="font-display text-xl font-bold tracking-tight text-text-primary hover:text-accent-green transition-colors">
                Fund<span className="text-accent-green">Radar</span>
              </Link>
              <nav className="hidden items-center gap-1 sm:flex">
                {NAV.map((n) => (
                  <Link key={n.href} href={n.href}
                    className="flex items-center gap-1.5 rounded-lg border border-bg-border bg-bg-card px-3 py-1.5 font-mono text-xs text-text-muted transition-colors hover:border-accent-green/30 hover:text-text-primary"
                  >
                    <span className="text-sm">{n.icon}</span>
                    {n.label}
                  </Link>
                ))}
              </nav>
            </div>
            <ThemeToggle />
          </header>
          <main className="animate-fade-in pt-5">{children}</main>
        </div>
      </body>
    </html>
  )
}
