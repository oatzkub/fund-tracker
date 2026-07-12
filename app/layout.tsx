import type { Metadata } from "next"
import Script from "next/script"
import type { ReactNode } from "react"
import ThemeToggle from "@/components/theme-toggle"
import "./globals.css"

export const metadata: Metadata = {
  title: "FundRadar - ATH Dashboard",
  description: "Global sector ETFs & crypto ATH tracker with Fibonacci levels.",
}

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
            <div className="flex items-center gap-3">
              <div className="font-display text-xl font-bold tracking-tight text-text-primary">
                Fund<span className="text-accent-green">Radar</span>
              </div>
              <span className="hidden rounded-full border border-bg-border bg-bg-card px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-text-muted sm:inline-block">
                ATH Dashboard
              </span>
            </div>
            <ThemeToggle />
          </header>
          <main className="animate-fade-in pt-5">{children}</main>
        </div>
      </body>
    </html>
  )
}
