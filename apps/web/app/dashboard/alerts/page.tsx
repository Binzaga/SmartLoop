import { adminFetch } from "@/lib/api"
import { BrandMark } from "@/components/BrandMark"
import { LanguageSwitch } from "@/components/LanguageSwitch"
import { IconAlert, IconArrowRight, IconClock } from "@/components/icons"
import {
  alertDisplayTitle,
  alertSeverityLabel,
  dateLocale,
  replaceVars,
} from "@/lib/dashboard-i18n"
import { getDashboardI18n } from "@/lib/dashboard-i18n-server"
import Link from "next/link"

export const dynamic = "force-dynamic"
export const revalidate = 0

interface FiredAlert {
  id: string
  productId: string
  productName: string
  title: string
  severity: string
  status: string
  context: Record<string, unknown>
  triggeredAt: string
  resolvedAt: string | null
}

interface GlobalRule {
  id: string
  productId: string
  name: string
  condition: { type: string }
  channels: string[]
  enabled: boolean
  lastTriggeredAt: string | null
}

const SEV_CLS: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-300",
  warning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  info: "border-sky-500/40 bg-sky-500/10 text-sky-300",
}

export default async function GlobalAlertsPage() {
  const { locale, t } = await getDashboardI18n()
  const [alertsRes, rulesRes, overview] = await Promise.all([
    adminFetch<{ alerts: FiredAlert[] }>("/admin/dashboard/alerts"),
    adminFetch<{ rules: GlobalRule[]; channelsByProduct: Record<string, number> }>(
      "/admin/alert-rules",
    ),
    adminFetch<{ products: Array<{ productId: string; name: string }> }>(
      "/admin/dashboard/overview",
    ),
  ])

  const nameById = new Map(overview.products.map((p) => [p.productId, p.name]))
  const channelsByProduct = rulesRes.channelsByProduct ?? {}

  // group rules by product
  const rulesByProduct = new Map<string, GlobalRule[]>()
  for (const r of rulesRes.rules) {
    const arr = rulesByProduct.get(r.productId) ?? []
    arr.push(r)
    rulesByProduct.set(r.productId, arr)
  }

  return (
    <>
      <header className="sl-glass sticky top-0 z-30 border-b border-border-soft">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <BrandMark size={28} />
              <span className="text-[17px] font-semibold tracking-tight">SmartLoop</span>
            </Link>
            <span className="text-text-quaternary">/</span>
            <span className="text-sm text-text-secondary">{t.alerts.nav}</span>
          </div>
          <LanguageSwitch locale={locale} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-8">
        <section className="mb-8">
          <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-accent-from">{t.alerts.eyebrow}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{t.alerts.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-secondary">
            {t.alerts.subtitle}
          </p>
        </section>

        {/* Recent fired alerts */}
        <section className="mb-10">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <IconAlert size={16} /> {t.alerts.recent}
          </h2>
          {alertsRes.alerts.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-soft px-4 py-6 text-center text-sm text-text-tertiary">
              {t.alerts.none}
            </p>
          ) : (
            <ul className="space-y-2">
              {alertsRes.alerts.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between rounded-lg border border-border-soft bg-bg-elev-2/60 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] ${
                          SEV_CLS[a.severity] ?? SEV_CLS.info
                        }`}
                      >
                        {alertSeverityLabel(a.severity, t)}
                      </span>
                      <span className="font-medium">{alertDisplayTitle(a.title, a.context, t)}</span>
                      {a.status === "resolved" && (
                        <span className="text-[11px] text-text-quaternary">{t.alerts.resolved}</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-text-tertiary">
                      {a.productName} · {new Date(a.triggeredAt).toLocaleString(dateLocale(locale))}
                    </div>
                  </div>
                  <Link
                    href={`/dashboard/products/${a.productId}/alerts`}
                    className="shrink-0 text-text-quaternary hover:text-text-primary"
                  >
                    <IconArrowRight size={14} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Per-product config overview */}
        <section>
          <h2 className="mb-3 text-base font-semibold">{t.alerts.perProduct}</h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {overview.products.map((p) => {
              const rules = rulesByProduct.get(p.productId) ?? []
              const enabledCount = rules.filter((r) => r.enabled).length
              return (
                <Link
                  key={p.productId}
                  href={`/dashboard/products/${p.productId}/alerts`}
                  className="group rounded-xl border border-border-soft bg-bg-elev-2/60 p-4 hover:border-border-strong"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{p.name}</span>
                    <IconArrowRight
                      size={13}
                      className="text-text-quaternary group-hover:text-text-primary"
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-text-tertiary">
                    <span>{replaceVars(t.alerts.rulesEnabled, { enabled: enabledCount, total: rules.length })}</span>
                    <span>{replaceVars(t.alerts.channels, { count: channelsByProduct[p.productId] ?? 0 })}</span>
                  </div>
                  {rules.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rules.slice(0, 4).map((r) => (
                        <span
                          key={r.id}
                          className="rounded bg-bg-elev-3 px-1.5 py-0.5 text-[11px] text-text-quaternary"
                        >
                          {t.alerts.ruleTypes[r.condition.type as keyof typeof t.alerts.ruleTypes] ?? r.condition.type}
                        </span>
                      ))}
                    </div>
                  )}
                </Link>
              )
            })}
          </div>
        </section>
      </main>
    </>
  )
}
