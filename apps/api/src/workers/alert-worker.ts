import { eq, inArray, sql } from "drizzle-orm"
import { db, schema } from "../db/client"
import { dispatchToChannel, type AlertChannel, type AlertPayload } from "../lib/alert-dispatch"

/**
 * Alert worker — periodically evaluates user-defined alert rules and dispatches
 * notifications to each rule's configured channels.
 *
 * Rules live in the `alert_rules` table (one or more per product). Each rule's
 * `condition` jsonb selects an evaluator; `channels` jsonb is an array of
 * `alert_channels` ids to notify.
 *
 * Supported condition types:
 *   - cluster_spike    : a bad-case cluster's 24h count >= multiplier x 7d daily avg
 *   - thumbs_down_rate : 👎 rate over a window exceeds a threshold
 *   - low_score        : avg overall score over a window drops below a threshold
 *   - error_rate       : error+timeout share over a window exceeds a threshold
 *
 * Dedup: each candidate carries a `dedupKey`; if an open (firing) alert with the
 * same key exists, we skip re-firing.
 */

const TICK_INTERVAL_MS = 5 * 60 * 1000 // every 5 min

let running = false
let timer: ReturnType<typeof setInterval> | null = null

export interface AlertRunStats {
  rulesEvaluated: number
  alertsFired: number
  durationMs: number
}

interface Candidate {
  dedupKey: string
  title: string
  severity: "info" | "warning" | "critical"
  context: Record<string, unknown>
}

type Condition =
  | { type: "cluster_spike"; multiplier: number; min24h: number }
  | { type: "thumbs_down_rate"; windowHours: number; threshold: number; minEvents: number }
  | { type: "low_score"; windowHours: number; threshold: number; minEvents: number }
  | { type: "error_rate"; windowHours: number; threshold: number; minEvents: number }

interface RuleRow {
  id: string
  productId: string
  name: string
  condition: Condition
  channels: string[]
}

export async function runAlertBatch(): Promise<AlertRunStats> {
  const started = Date.now()
  let alertsFired = 0

  // Load all enabled rules
  const rules = (await db
    .select({
      id: schema.alertRules.id,
      productId: schema.alertRules.productId,
      name: schema.alertRules.name,
      condition: schema.alertRules.condition,
      channels: schema.alertRules.channels,
    })
    .from(schema.alertRules)
    .where(eq(schema.alertRules.enabled, true))) as unknown as RuleRow[]

  for (const rule of rules) {
    let candidates: Candidate[] = []
    try {
      candidates = await evaluateRule(rule)
    } catch {
      continue // a bad rule shouldn't kill the batch
    }

    for (const c of candidates) {
      // Dedup: skip if an open alert with same key exists
      const existing = await db.execute(sql`
        select id from alerts
        where status = 'firing' and context->>'dedupKey' = ${c.dedupKey}
        limit 1
      `)
      if ((existing as unknown as any[]).length > 0) continue

      await db.insert(schema.alerts).values({
        ruleId: rule.id,
        productId: rule.productId,
        title: c.title,
        severity: c.severity,
        context: c.context as unknown as object,
      })

      // Resolve channels and dispatch (best-effort)
      const channels = await loadChannels(rule.channels)
      const payload: AlertPayload = {
        title: c.title,
        severity: c.severity,
        context: c.context,
        triggeredAt: new Date().toISOString(),
      }
      for (const ch of channels) {
        try {
          await dispatchToChannel(ch, payload)
        } catch {
          // swallow — alert is persisted; channel failure shouldn't block others
        }
      }

      // Stamp last_triggered_at
      await db
        .update(schema.alertRules)
        .set({ lastTriggeredAt: new Date() })
        .where(eq(schema.alertRules.id, rule.id))

      alertsFired++
    }
  }

  return { rulesEvaluated: rules.length, alertsFired, durationMs: Date.now() - started }
}

async function loadChannels(ids: string[]): Promise<AlertChannel[]> {
  if (!ids || ids.length === 0) return []
  const rows = await db
    .select()
    .from(schema.alertChannels)
    .where(inArray(schema.alertChannels.id, ids))
  return rows
    .filter((r) => r.enabled)
    .map((r) => ({ id: r.id, type: r.type, name: r.name, url: r.url, secret: r.secret }))
}

async function evaluateRule(rule: RuleRow): Promise<Candidate[]> {
  const c = rule.condition
  switch (c.type) {
    case "cluster_spike":
      return evalClusterSpike(rule.productId, c.multiplier, c.min24h)
    case "thumbs_down_rate":
      return evalThumbsDownRate(rule, c.windowHours, c.threshold, c.minEvents)
    case "low_score":
      return evalLowScore(rule, c.windowHours, c.threshold, c.minEvents)
    case "error_rate":
      return evalErrorRate(rule, c.windowHours, c.threshold, c.minEvents)
    default:
      return []
  }
}

async function evalClusterSpike(
  productId: string,
  multiplier: number,
  min24h: number,
): Promise<Candidate[]> {
  const rows = await db.execute(sql`
    with stats as (
      select
        c.id as cluster_id, c.name as cluster_name, c.category, c.event_count_24h,
        coalesce((
          select avg(daily_count)::float from (
            select count(*)::int as daily_count
            from events e
            where e.cluster_id = c.id
              and e.created_at < now() - interval '24 hours'
              and e.created_at >= now() - interval '8 days'
            group by date_trunc('day', e.created_at)
          ) d
        ), 0) as baseline_daily_avg
      from clusters c
      where c.status = 'active' and c.product_id = ${productId}
        and c.event_count_24h >= ${min24h}
    )
    select * from stats
    where event_count_24h >= ${multiplier} * greatest(baseline_daily_avg, 1)
  `)
  const spikes = rows as unknown as Array<{
    cluster_id: string
    cluster_name: string
    category: string
    event_count_24h: number
    baseline_daily_avg: number
  }>
  return spikes.map((s) => {
    const ratio = s.baseline_daily_avg > 0 ? s.event_count_24h / s.baseline_daily_avg : Infinity
    return {
      dedupKey: `cluster_spike:${s.cluster_id}`,
      title: `差评簇飙升 — ${s.cluster_name}`,
      severity: ratio >= 5 ? "critical" : "warning",
      context: {
        dedupKey: `cluster_spike:${s.cluster_id}`,
        productId,
        clusterId: s.cluster_id,
        clusterName: s.cluster_name,
        category: s.category,
        count24h: s.event_count_24h,
        baselineDaily: Number(s.baseline_daily_avg.toFixed(2)),
        ratio: Number.isFinite(ratio) ? Number(ratio.toFixed(2)) : null,
      },
    }
  })
}

async function evalThumbsDownRate(
  rule: RuleRow,
  windowHours: number,
  threshold: number,
  minEvents: number,
): Promise<Candidate[]> {
  const rows = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (where rating = 'down')::int as downs
    from feedback
    where product_id = ${rule.productId}
      and created_at >= now() - (${windowHours} * interval '1 hour')
  `)
  const r = (rows as unknown as Array<{ total: number; downs: number }>)[0]
  if (!r || r.total < minEvents) return []
  const rate = r.downs / r.total
  if (rate <= threshold) return []
  return [
    {
      dedupKey: `tdr:${rule.id}`,
      title: `差评率过高 — ${(rate * 100).toFixed(0)}%`,
      severity: rate >= threshold * 1.5 ? "critical" : "warning",
      context: {
        dedupKey: `tdr:${rule.id}`,
        productId: rule.productId,
        metric: "thumbs_down_rate",
        value: `${(rate * 100).toFixed(1)}%`,
        threshold: `${(threshold * 100).toFixed(0)}%`,
        windowHours,
        samples: r.total,
      },
    },
  ]
}

async function evalLowScore(
  rule: RuleRow,
  windowHours: number,
  threshold: number,
  minEvents: number,
): Promise<Candidate[]> {
  const rows = await db.execute(sql`
    select
      count(*) filter (where scores is not null)::int as judged,
      avg((scores->>'overall')::numeric) filter (where scores is not null) as avg_overall
    from events
    where product_id = ${rule.productId}
      and created_at >= now() - (${windowHours} * interval '1 hour')
  `)
  const r = (rows as unknown as Array<{ judged: number; avg_overall: string | null }>)[0]
  if (!r || r.judged < minEvents || r.avg_overall == null) return []
  const avg = Number(r.avg_overall)
  if (avg >= threshold) return []
  return [
    {
      dedupKey: `lowscore:${rule.id}`,
      title: `平均分下跌 — ${avg.toFixed(2)}`,
      severity: avg <= threshold * 0.7 ? "critical" : "warning",
      context: {
        dedupKey: `lowscore:${rule.id}`,
        productId: rule.productId,
        metric: "avg_overall",
        value: avg.toFixed(2),
        threshold: threshold.toFixed(2),
        windowHours,
        samples: r.judged,
      },
    },
  ]
}

async function evalErrorRate(
  rule: RuleRow,
  windowHours: number,
  threshold: number,
  minEvents: number,
): Promise<Candidate[]> {
  const rows = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (where status in ('error','timeout'))::int as errors
    from events
    where product_id = ${rule.productId}
      and created_at >= now() - (${windowHours} * interval '1 hour')
  `)
  const r = (rows as unknown as Array<{ total: number; errors: number }>)[0]
  if (!r || r.total < minEvents) return []
  const rate = r.errors / r.total
  if (rate <= threshold) return []
  return [
    {
      dedupKey: `errrate:${rule.id}`,
      title: `错误率过高 — ${(rate * 100).toFixed(0)}%`,
      severity: rate >= threshold * 1.5 ? "critical" : "warning",
      context: {
        dedupKey: `errrate:${rule.id}`,
        productId: rule.productId,
        metric: "error_rate",
        value: `${(rate * 100).toFixed(1)}%`,
        threshold: `${(threshold * 100).toFixed(0)}%`,
        windowHours,
        samples: r.total,
      },
    },
  ]
}

export function startAlertWorker(logger: { info: Function; error: Function }) {
  if (timer) return () => stopAlertWorker()
  const tick = async () => {
    if (running) return
    running = true
    try {
      const stats = await runAlertBatch()
      if (stats.alertsFired > 0) {
        logger.info(stats, "[alert] batch — alerts fired")
      }
    } catch (err) {
      logger.error({ err }, "[alert] tick failed")
    } finally {
      running = false
    }
  }
  timer = setInterval(tick, TICK_INTERVAL_MS)
  void tick()
  logger.info({ intervalMs: TICK_INTERVAL_MS }, "[alert] worker started")
  return () => stopAlertWorker()
}

export function stopAlertWorker() {
  if (timer) clearInterval(timer)
  timer = null
}
