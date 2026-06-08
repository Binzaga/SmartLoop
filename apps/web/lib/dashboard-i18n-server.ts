import { cookies } from "next/headers"
import {
  DASHBOARD_LOCALE_COOKIE,
  getDashboardStrings,
  type DashboardStrings,
} from "@/lib/dashboard-i18n"
import type { Locale } from "@/lib/i18n"

export async function getDashboardLocale(): Promise<Locale> {
  const cookieStore = await cookies()
  const value = cookieStore.get(DASHBOARD_LOCALE_COOKIE)?.value
  return value === "en" ? "en" : "zh"
}

export async function getDashboardI18n(): Promise<{
  locale: Locale
  t: DashboardStrings
}> {
  const locale = await getDashboardLocale()
  return { locale, t: getDashboardStrings(locale) }
}
