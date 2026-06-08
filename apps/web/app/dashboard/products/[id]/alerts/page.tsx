import { adminFetch } from "@/lib/api"
import { BrandMark } from "@/components/BrandMark"
import { LanguageSwitch } from "@/components/LanguageSwitch"
import { replaceVars } from "@/lib/dashboard-i18n"
import { getDashboardI18n } from "@/lib/dashboard-i18n-server"
import { notFound } from "next/navigation"
import Link from "next/link"
import { AlertConfigPanel, type Channel, type Rule } from "@/components/alerts/AlertConfigPanel"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function ProductAlertsPage(props: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getDashboardI18n()
  const { id } = await props.params
  let channels: Channel[] = []
  let rules: Rule[] = []
  let productName = id
  try {
    const [chRes, ruleRes, product] = await Promise.all([
      adminFetch<{ channels: Channel[] }>(
        `/admin/products/${encodeURIComponent(id)}/alert-channels`,
      ),
      adminFetch<{ rules: Rule[] }>(
        `/admin/products/${encodeURIComponent(id)}/alert-rules`,
      ),
      adminFetch<{ product: { name: string } }>(
        `/admin/dashboard/products/${encodeURIComponent(id)}`,
      ),
    ])
    channels = chRes.channels
    rules = ruleRes.rules
    productName = product.product.name
  } catch (err) {
    if (`${err}`.includes("404")) notFound()
    throw err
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
            <Link
              href={`/dashboard/products/${id}`}
              className="text-sm text-text-secondary hover:text-text-primary"
            >
              {productName}
            </Link>
            <span className="text-text-quaternary">/</span>
            <span className="text-sm text-text-secondary">{t.alerts.nav}</span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitch locale={locale} />
            <Link
              href="/dashboard/alerts"
              className="text-sm text-text-secondary hover:text-text-primary"
            >
              {t.alerts.globalAlerts}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 pb-20 pt-8">
        <section className="mb-8">
          <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-accent-from">
            {t.alerts.eyebrow}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">{t.alerts.configTitle}</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-secondary">
            {replaceVars(t.alerts.configSubtitle, { productName })}
          </p>
        </section>

        <AlertConfigPanel
          productId={id}
          channels={channels}
          rules={rules}
          t={t.alertPanel}
          ruleTypes={t.alerts.ruleTypes}
          locale={locale}
        />
      </main>
    </>
  )
}
