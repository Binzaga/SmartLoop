"use client"

import { useEffect, useState } from "react"
import { IconMoon, IconSun } from "@/components/icons"

type ThemeMode = "dark" | "light"

const storageKey = "smartloop-theme"

function setDocumentTheme(theme: ThemeMode) {
  document.documentElement.dataset.theme = theme
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeMode>("dark")

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(storageKey)
    if (savedTheme === "light") {
      setTheme("light")
      setDocumentTheme("light")
    } else {
      setTheme("dark")
      setDocumentTheme("dark")
    }
  }, [])

  const selectTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme)
    setDocumentTheme(nextTheme)
    window.localStorage.setItem(storageKey, nextTheme)
  }

  return (
    <div
      className="inline-flex h-7 items-center rounded-lg border border-border-soft bg-bg-elev-1 p-0.5"
      role="group"
      aria-label="主题模式"
    >
      <button
        type="button"
        title="暗色模式"
        aria-label="暗色模式"
        aria-pressed={theme === "dark"}
        onClick={() => selectTheme("dark")}
        className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
          theme === "dark"
            ? "bg-bg-elev-3 text-text-primary shadow-sm"
            : "text-text-tertiary hover:text-text-primary"
        }`}
      >
        <IconMoon size={13} />
      </button>
      <button
        type="button"
        title="亮色模式"
        aria-label="亮色模式"
        aria-pressed={theme === "light"}
        onClick={() => selectTheme("light")}
        className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
          theme === "light"
            ? "bg-bg-elev-3 text-text-primary shadow-sm"
            : "text-text-tertiary hover:text-text-primary"
        }`}
      >
        <IconSun size={13} />
      </button>
    </div>
  )
}
