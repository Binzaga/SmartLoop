import { adminFetch } from "@/lib/api"
import { BrandMark } from "@/components/BrandMark"
import { LanguageSwitch } from "@/components/LanguageSwitch"
import { HealthRing } from "@/components/HealthRing"
import { Sparkline } from "@/components/Sparkline"
import {
  IconActivity,
  IconAlert,
  IconArrowRight,
  IconBrain,
  IconChart,
  IconCheck,
  IconClock,
  IconHeart,
  IconThumbsDown,
  IconThumbsUp,
} from "@/components/icons"
import type { DashboardStrings } from "@/lib/dashboard-i18n"
import {
  alertDisplayTitle,
  alertSeverityLabel,
  dateLocale,
  replaceVars,
} from "@/lib/dashboard-i18n"
import { getDashboardI18n } from "@/lib/dashboard-i18n-server"
import type { Locale } from "@/lib/i18n"
import Link from "next/link"
import { notFound } from "next/navigation"

export const dynamic = "force-dynamic"
export const revalidate = 0

interface ProductDetail {
  product: {
    id: string
    name: string
    ownerTeam: string | null
    description: string | null
    createdAt: string
  }
  stats: {
    event_count_24h: number
    event_count_7d: number
    avg_overall_24h: number | null
    avg_overall_7d: number | null
    hallucination_24h: number
    avg_latency_24h: number
    feedback_count_24h: number
    downs_24h: number
    ups_24h: number
  }
  trend: Array<{
    day: string
    events: number
    avgScore: number | null
    hallucinations: number
  }>
  recentEvents: Array<{
    id: string
    inputMessage: string | null
    outputMessage: string | null
    model: string | null
    overallScore: number | null
    tags: string[]
    rating: "up" | "down" | "neutral" | null
    createdAt: string
  }>
  tagDistribution: Array<{ tag: string; count: number }>
  clusters?: Array<{
    id: string
    name: string
    description: string | null
    category: string
    eventCount24h: number
    eventCount7d: number
    eventCountTotal: number
    representativeEventIds: string[]
    status: "active" | "resolved" | "monitoring"
  }>
  alerts?: Array<{
    id: string
    title: string
    severity: "info" | "warning" | "critical"
    context: Record<string, unknown>
    status: "firing" | "resolved"
    triggeredAt: string
    resolvedAt: string | null
  }>
}

const TAG_META: Record<string, { label: string; tone: string }> = {
  hallucination: { label: "Hallucination", tone: "red" },
  too_long: { label: "Too long", tone: "amber" },
  too_short: { label: "Too short", tone: "amber" },
  off_topic: { label: "Off topic", tone: "amber" },
  format_violation: { label: "Format violation", tone: "amber" },
  safety_violation: { label: "Safety violation", tone: "red" },
  multilingual_drift: { label: "Multilingual drift", tone: "indigo" },
  wrong_lookup: { label: "Wrong tool result", tone: "indigo" },
}

export default async function ProductDetail(props: {
  params: Promise<{ id: string }>
}) {
  const { locale, t } = await getDashboardI18n()
  const { id } = await props.params
  let data: ProductDetail | undefined
  try {
    data = await adminFetch<ProductDetail>(`/admin/dashboard/products/${encodeURIComponent(id)}`)
  } catch (err) {
    if (`${err}`.includes("404")) notFound()
    throw err
  }
  if (!data) notFound()

  const { product, stats, trend, recentEvents, tagDistribution, clusters = [], alerts = [] } = data

  // Health score (simple composite)
  let score = 100
  if (stats.avg_overall_24h !== null) score -= Math.max(0, (4 - stats.avg_overall_24h) * 10)
  if (stats.feedback_count_24h > 0)
    score -= (stats.downs_24h / stats.feedback_count_24h) * 100 * 0.4
  if (stats.event_count_24h > 0)
    score -= Math.min(40, (stats.hallucination_24h / stats.event_count_24h) * 100 * 0.5)
  const healthScore = Math.max(0, Math.min(100, Math.round(score)))

  const series = trend.map((d) => d.events)

  return (
    <>
      <DashboardNav productName={product.name} t={t} locale={locale} />
      <main className="mx-auto max-w-7xl px-6 pb-20 pt-8">
        <Breadcrumb productId={product.id} productName={product.name} t={t} />

        <header className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="md:col-span-2">
            <div className="mb-3 flex items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
              <code className="sl-mono rounded bg-bg-elev-2 px-2 py-0.5 text-[11px] text-text-secondary">
                {product.id}
              </code>
            </div>
            {product.ownerTeam && (
              <p className="text-sm text-text-secondary">
                {t.product.owner} · <span className="text-text-primary">{product.ownerTeam}</span>
              </p>
            )}
            {product.description && (
              <p className="mt-3 max-w-2xl text-sm text-text-tertiary">{product.description}</p>
            )}
            <p className="mt-2 text-[11px] text-text-quaternary">
              {t.product.created} {new Date(product.createdAt).toLocaleDateString(dateLocale(locale))}
            </p>
          </div>
          <div className="flex items-center justify-end gap-6">
            <div className="flex flex-col items-end gap-3">
              <HealthRing score={healthScore} size={104} label={t.common.health} />
              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/products/${product.id}/alerts`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft bg-bg-elev-1 px-3 py-1.5 text-[11px] text-text-secondary hover:border-border hover:text-text-primary"
                >
                  {t.product.alertConfig}
                  <IconArrowRight size={11} />
                </Link>
                <Link
                  href={`/dashboard/products/${product.id}/replays`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft bg-bg-elev-1 px-3 py-1.5 text-[11px] text-text-secondary hover:border-border hover:text-text-primary"
                >
                  {t.product.replaySandbox}
                  <IconArrowRight size={11} />
                </Link>
              </div>
            </div>
          </div>
        </header>

        {/* KPI strip */}
        <section className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi
            icon={<IconActivity size={14} />}
            label={t.product.events24h}
            value={stats.event_count_24h.toLocaleString()}
            sub={replaceVars(t.product.in7d, { count: stats.event_count_7d.toLocaleString() })}
          />
          <Kpi
            icon={<IconHeart size={14} />}
            label={t.product.avgScore24h}
            value={stats.avg_overall_24h !== null ? stats.avg_overall_24h.toFixed(2) : "—"}
            sub={stats.avg_overall_7d !== null ? replaceVars(t.product.avgScore7d, { score: stats.avg_overall_7d.toFixed(2) }) : t.product.noJudgedEvents}
            tone={stats.avg_overall_24h !== null && stats.avg_overall_24h < 3.5 ? "warn" : "default"}
          />
          <Kpi
            icon={<IconBrain size={14} />}
            label={t.product.hallucination24h}
            value={stats.hallucination_24h.toString()}
            sub={stats.event_count_24h > 0 ? `${((stats.hallucination_24h / stats.event_count_24h) * 100).toFixed(1)}%` : "0%"}
            tone={stats.hallucination_24h > 0 ? "warn" : "default"}
          />
          <Kpi
            icon={<IconClock size={14} />}
            label={t.product.avgLatency}
            value={stats.avg_latency_24h > 0 ? `${stats.avg_latency_24h}ms` : "—"}
            sub={stats.event_count_24h > 0 ? t.product.all24hEvents : t.product.noEvents}
          />
        </section>

        {/* 7-day trend */}
        <section className="mb-10">
          <div className="mb-3 flex items-baseline justify-between border-b border-border-soft pb-3">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
              <IconChart size={14} className="text-accent-from" />
              {t.product.activityTrend}
            </h2>
            <span className="text-[11px] text-text-tertiary">
              {replaceVars(t.product.dayBuckets, { count: trend.length })}
            </span>
          </div>
          <div className="sl-card p-6">
            {trend.length === 0 ? (
              <p className="py-6 text-center text-sm text-text-tertiary">{t.product.noActivity7d}</p>
            ) : (
              <div className="flex items-end gap-6">
                <Sparkline values={series} width={600} height={80} />
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  {trend.slice(-4).map((d) => (
                    <div key={d.day}>
                      <p className="text-text-tertiary">{new Date(d.day).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric" })}</p>
                      <p className="font-medium tabular-nums">{d.events} {t.product.events}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Firing alerts (if any) */}
        {alerts.filter((a) => a.status === "firing").length > 0 && (
          <section className="mb-10">
            <div className="mb-3 flex items-baseline justify-between border-b border-border-soft pb-3">
              <h2 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
                <IconAlert size={14} className="text-red-400" />
                {t.product.firingAlerts}
              </h2>
              <span className="text-[11px] text-red-300">
                {replaceVars(t.product.active, { count: alerts.filter((a) => a.status === "firing").length })}
              </span>
            </div>
            <div className="space-y-3">
              {alerts
                .filter((a) => a.status === "firing")
                .map((a) => {
                  const ctx = a.context as Record<string, any>
                  const tone =
                    a.severity === "critical"
                      ? "border-red-500/40 bg-red-500/[0.06]"
                      : "border-amber-500/40 bg-amber-500/[0.06]"
                  return (
                    <div key={a.id} className={`sl-card flex items-start gap-4 ${tone} p-5`}>
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          a.severity === "critical" ? "bg-red-500/15 text-red-300" : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        <IconAlert size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{alertDisplayTitle(a.title, a.context, t)}</p>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                              a.severity === "critical"
                                ? "border-red-500/30 bg-red-500/10 text-red-300"
                                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                            }`}
                          >
                            {alertSeverityLabel(a.severity, t)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-text-secondary">
                          {replaceVars(t.product.alertStats, {
                            count: String(ctx.count24h),
                            baseline: String(ctx.baselineDaily),
                            ratio: String(ctx.ratio?.toFixed?.(1) ?? "∞"),
                          })}
                        </p>
                        <p className="mt-2 text-[11px] text-text-tertiary">
                          {t.product.triggered} {new Date(a.triggeredAt).toLocaleString(dateLocale(locale), { hour12: false })}
                        </p>
                      </div>
                    </div>
                  )
                })}
            </div>
          </section>
        )}

        {/* Bad-case clusters */}
        <section className="mb-10">
          <div className="mb-3 flex items-baseline justify-between border-b border-border-soft pb-3">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
              <IconAlert size={14} className="text-accent-from" />
              {t.product.badCaseClusters}
            </h2>
            <span className="text-[11px] text-text-tertiary">
              {clusters.length > 0
                ? replaceVars(t.product.clustersActive, { count: clusters.length })
                : t.product.autoClustering}
            </span>
          </div>

          {clusters.length > 0 && (
            <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {clusters.map((c) => {
                const clusterName = t.tagLabels[c.category as keyof typeof t.tagLabels] ?? c.name
                return (
                <div key={c.id} className="sl-card sl-card-hover p-5">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold tracking-tight">{clusterName}</h3>
                      <code className="sl-mono text-[10px] text-text-tertiary">{c.category}</code>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-semibold tabular-nums">{c.eventCount24h}</p>
                      <p className="text-[10px] uppercase tracking-wider text-text-tertiary">{t.product.cluster24h}</p>
                    </div>
                  </div>
                  {c.description && (
                    <p className="mb-3 text-[12px] leading-relaxed text-text-secondary">{c.description}</p>
                  )}
                  <div className="border-t border-border-soft pt-3 text-[11px]">
                    <div className="flex items-center justify-between text-text-tertiary">
                      <span>
                        {replaceVars(t.product.clusterStats, {
                          events7d: c.eventCount7d,
                          total: c.eventCountTotal,
                        })}
                      </span>
                      {c.representativeEventIds.length > 0 && (
                        <Link
                          href={`/dashboard/events/${c.representativeEventIds[0]}`}
                          className="inline-flex items-center gap-1 hover:text-text-primary"
                        >
                          {t.product.seeExample} <IconArrowRight size={10} />
                        </Link>
                      )}
                    </div>
                    <Link
                      href={`/dashboard/products/${product.id}/replays/new?source=cluster&clusterId=${c.id}&clusterName=${encodeURIComponent(clusterName)}&name=${encodeURIComponent(replaceVars(t.product.fixForCluster, { cluster: clusterName }))}`}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent-from/30 bg-accent-from/10 px-3 py-1.5 text-[11px] font-medium text-accent-from transition hover:bg-accent-from/15"
                    >
                      {t.product.testPromptOnCluster}
                      <IconArrowRight size={10} />
                    </Link>
                  </div>
                </div>
                )
              })}
            </div>
          )}

          {tagDistribution.length === 0 ? (
            <div className="sl-card sl-dots p-12 text-center text-sm text-text-tertiary">
              {t.product.noBadCases}
            </div>
          ) : (
            <div className="sl-card p-6">
              <ClusterStackedBar dist={tagDistribution} />
              <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {tagDistribution.map((d) => (
                  <ClusterRow key={d.tag} tag={d.tag} count={d.count} t={t} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Recent events */}
        <section>
          <div className="mb-3 flex items-baseline justify-between border-b border-border-soft pb-3">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
              <IconActivity size={14} className="text-accent-from" />
              {t.product.recentEvents}
            </h2>
            <span className="text-[11px] text-text-tertiary">{replaceVars(t.product.latestCount, { count: recentEvents.length })}</span>
          </div>
          <EventTable events={recentEvents} t={t} locale={locale} />
        </section>
      </main>
      <Footer t={t} />
    </>
  )
}

// ============================================================================

function DashboardNav({
  productName,
  t,
  locale,
}: {
  productName: string
  t: DashboardStrings
  locale: Locale
}) {
  return (
    <header className="sl-glass sticky top-0 z-30 border-b border-border-soft">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <BrandMark size={28} />
            <span className="text-[17px] font-semibold tracking-tight">SmartLoop</span>
          </Link>
          <span className="text-text-quaternary">/</span>
          <span className="text-sm text-text-secondary">{productName}</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitch locale={locale} />
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft bg-bg-elev-1 px-3 py-1.5 text-xs text-text-secondary hover:border-border"
          >
            {t.common.backToOverview}
          </Link>
        </div>
      </div>
    </header>
  )
}

function Breadcrumb({
  productId,
  productName,
  t,
}: {
  productId: string
  productName: string
  t: DashboardStrings
}) {
  return (
    <nav className="mb-6 flex items-center gap-2 text-xs text-text-tertiary">
      <Link href="/dashboard" className="hover:text-text-primary">
        {t.common.dashboard}
      </Link>
      <span>/</span>
      <Link href="/dashboard" className="hover:text-text-primary">
        {t.common.products}
      </Link>
      <span>/</span>
      <span className="text-text-secondary">
        {productName} <code className="sl-mono ml-1 text-text-tertiary">{productId}</code>
      </span>
    </nav>
  )
}

function Kpi({
  icon,
  label,
  value,
  sub,
  tone = "default",
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub?: string
  tone?: "default" | "warn" | "crit"
}) {
  const valueColor = tone === "warn" ? "text-amber-400" : tone === "crit" ? "text-red-400" : "text-text-primary"
  return (
    <div className="sl-card p-5">
      <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-text-tertiary">
        {icon}
        {label}
      </div>
      <div className={`mt-3 text-3xl font-semibold tabular-nums tracking-tight ${valueColor}`}>{value}</div>
      {sub && <p className="mt-1 text-[11px] text-text-tertiary">{sub}</p>}
    </div>
  )
}

function ClusterStackedBar({ dist }: { dist: Array<{ tag: string; count: number }> }) {
  const total = dist.reduce((s, d) => s + d.count, 0)
  if (total === 0) return null
  return (
    <div className="flex h-2.5 overflow-hidden rounded-full bg-bg-elev-3">
      {dist.map((d) => {
        const tone = TAG_META[d.tag]?.tone ?? "amber"
        const color =
          tone === "red"
            ? "bg-red-500"
            : tone === "amber"
              ? "bg-amber-500"
              : tone === "indigo"
                ? "bg-indigo-500"
                : "bg-text-quaternary"
        return <div key={d.tag} className={color} style={{ width: `${(d.count / total) * 100}%` }} />
      })}
    </div>
  )
}

function ClusterRow({
  tag,
  count,
  t,
}: {
  tag: string
  count: number
  t: DashboardStrings
}) {
  const meta = TAG_META[tag] ?? { label: tag, tone: "amber" }
  const label = t.tagLabels[tag as keyof typeof t.tagLabels] ?? meta.label
  const tone =
    meta.tone === "red"
      ? "border-red-500/30 bg-red-500/10 text-red-300"
      : meta.tone === "amber"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
        : meta.tone === "indigo"
          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
          : "border-border-soft bg-bg-elev-2 text-text-secondary"
  const dotColor =
    meta.tone === "red"
      ? "bg-red-500"
      : meta.tone === "amber"
        ? "bg-amber-500"
        : meta.tone === "indigo"
          ? "bg-indigo-500"
          : "bg-text-quaternary"
  return (
    <div className={`flex items-center justify-between rounded-lg border bg-bg-elev-2/40 p-3 ${tone.split(" ").filter(c => c.startsWith("border")).join(" ")}`}>
      <span className="inline-flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${dotColor}`} />
        <span className="text-sm">{label}</span>
      </span>
      <span className="tabular-nums text-sm font-medium">{count}</span>
    </div>
  )
}

function EventTable({
  events,
  t,
  locale,
}: {
  events: ProductDetail["recentEvents"]
  t: DashboardStrings
  locale: Locale
}) {
  if (events.length === 0) {
    return (
      <div className="sl-card sl-dots p-12 text-center text-sm text-text-tertiary">{t.product.noEventsYet}</div>
    )
  }
  return (
    <div className="sl-card overflow-hidden">
      <table className="w-full text-sm">
        <thead className="border-b border-border-soft bg-bg-elev-2/40 text-left text-[10px] uppercase tracking-[0.18em] text-text-tertiary">
          <tr>
            <th className="px-5 py-3 font-medium">{t.product.time}</th>
            <th className="px-5 py-3 font-medium">{t.product.userInput}</th>
            <th className="px-5 py-3 font-medium">{t.product.score}</th>
            <th className="px-5 py-3 font-medium">{t.product.tags}</th>
            <th className="px-5 py-3 font-medium">{t.product.feedback}</th>
            <th className="px-5 py-3 font-medium" />
          </tr>
        </thead>
        <tbody>
          {events.map((e, i) => (
            <tr
              key={e.id}
              className={`group border-t border-border-soft transition hover:bg-bg-elev-2/60 ${
                i === 0 ? "bg-accent-from/[0.025]" : ""
              }`}
            >
              <td className="px-5 py-3 align-top text-[11px] text-text-tertiary whitespace-nowrap tabular-nums">
                {new Date(e.createdAt).toLocaleString(dateLocale(locale), { hour12: false })}
              </td>
              <td className="px-5 py-3 align-top">
                <div className="max-w-md truncate" title={e.inputMessage ?? ""}>
                  {e.inputMessage ?? <span className="text-text-tertiary">—</span>}
                </div>
                {e.outputMessage && (
                  <div className="mt-1 max-w-md truncate text-[11px] text-text-tertiary" title={e.outputMessage}>
                    → {e.outputMessage}
                  </div>
                )}
              </td>
              <td className="px-5 py-3 align-top">
                <ScoreChip score={e.overallScore} />
              </td>
              <td className="px-5 py-3 align-top">
                <div className="flex flex-wrap gap-1">
                  {e.tags.map((tag) => (
                    <Tag key={tag} tag={tag} strings={t} />
                  ))}
                </div>
              </td>
              <td className="px-5 py-3 align-top">
                {e.rating === "up" && <IconThumbsUp size={14} className="text-emerald-400" />}
                {e.rating === "down" && <IconThumbsDown size={14} className="text-red-400" />}
                {!e.rating && <span className="text-text-quaternary">—</span>}
              </td>
              <td className="px-5 py-3 align-top">
                <Link
                  href={`/dashboard/events/${e.id}`}
                  className="inline-flex items-center gap-1 text-[11px] text-text-tertiary opacity-0 transition group-hover:opacity-100 hover:text-text-primary"
                >
                  {t.product.details} <IconArrowRight size={10} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ScoreChip({ score }: { score: number | null }) {
  if (score === null) {
    return <span className="text-[11px] text-text-tertiary">—</span>
  }
  const tone =
    score >= 4
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : score >= 3
        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
        : "border-red-500/30 bg-red-500/10 text-red-300"
  return (
    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${tone}`}>
      {score}
    </span>
  )
}

function Tag({ tag, strings }: { tag: string; strings: DashboardStrings }) {
  const meta = TAG_META[tag]
  const tone =
    tag === "good"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : meta?.tone === "red"
        ? "border-red-500/30 bg-red-500/10 text-red-300"
        : meta?.tone === "amber"
          ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
          : meta?.tone === "indigo"
            ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
            : "border-border bg-bg-elev-2 text-text-secondary"
  return (
    <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${tone}`}>
      {strings.tagLabels[tag as keyof typeof strings.tagLabels] ?? meta?.label ?? tag}
    </span>
  )
}

function Footer({ t }: { t: DashboardStrings }) {
  return (
    <footer className="border-t border-border-soft py-6 text-center text-[11px] text-text-tertiary">
      <span>{t.common.footer}</span>
    </footer>
  )
}
