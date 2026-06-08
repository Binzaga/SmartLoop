"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import type { Locale } from "@/lib/i18n"
import { switchLabel } from "@/lib/dashboard-i18n"

export function LanguageSwitch({ locale }: { locale: Locale }) {
  return (
    <Suspense fallback={<LanguageLink locale={locale} nextPath="/dashboard" />}>
      <LanguageSwitchInner locale={locale} />
    </Suspense>
  )
}

function LanguageSwitchInner({ locale }: { locale: Locale }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const query = searchParams.toString()
  const nextPath = query ? `${pathname}?${query}` : pathname
  return <LanguageLink locale={locale} nextPath={nextPath} />
}

function LanguageLink({
  locale,
  nextPath,
}: {
  locale: Locale
  nextPath: string
}) {
  const nextLocale: Locale = locale === "zh" ? "en" : "zh"
  return (
    <Link
      href={`/locale?locale=${nextLocale}&next=${encodeURIComponent(nextPath)}`}
      className="inline-flex h-7 items-center justify-center rounded-md border border-border-soft bg-bg-elev-1 px-2.5 text-[11px] font-medium text-text-secondary hover:border-border hover:text-text-primary"
      aria-label={locale === "zh" ? "Switch to English" : "切换到中文"}
    >
      {switchLabel(locale)}
    </Link>
  )
}
