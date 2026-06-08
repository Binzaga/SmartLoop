import { NextRequest, NextResponse } from "next/server"
import { DASHBOARD_LOCALE_COOKIE } from "@/lib/dashboard-i18n"
import type { Locale } from "@/lib/i18n"

export function GET(request: NextRequest) {
  const locale: Locale = request.nextUrl.searchParams.get("locale") === "en" ? "en" : "zh"
  const next = request.nextUrl.searchParams.get("next")
  const target = next?.startsWith("/") ? next : "/dashboard"
  const response = NextResponse.redirect(new URL(target, request.url))
  response.cookies.set(DASHBOARD_LOCALE_COOKIE, locale, {
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  })
  return response
}
