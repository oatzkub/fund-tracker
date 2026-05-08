"use client"

import { useEffect, useState } from "react"

type Theme = "dark" | "light"

const STORAGE_KEY = "fundradar-theme"

function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  root.classList.toggle("dark", theme === "dark")
  root.style.colorScheme = theme
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "dark"

  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === "dark" || stored === "light") return stored

  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark")
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const initial = getInitialTheme()
    setTheme(initial)
    applyTheme(initial)
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    applyTheme(theme)
    window.localStorage.setItem(STORAGE_KEY, theme)
  }, [hydrated, theme])

  return (
    <button
      type="button"
      onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
      className="inline-flex items-center gap-2 rounded-lg border border-bg-border bg-bg-base px-3 py-2 text-xs font-mono uppercase tracking-wider text-text-muted transition-colors hover:border-accent-blue/40 hover:text-text-primary"
      aria-label="Toggle color mode"
      aria-pressed={theme === "light"}
    >
      <span className="inline-flex h-2 w-2 rounded-full bg-current" />
      {theme === "dark" ? "Night" : "Day"}
    </button>
  )
}
