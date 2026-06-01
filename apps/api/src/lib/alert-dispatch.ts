import { createHmac } from "crypto"

/** A notification channel row (subset used for dispatch). */
export interface AlertChannel {
  id: string
  type: string // 'dingtalk' | 'generic'
  name: string
  url: string
  secret: string | null
}

/** The payload we hand to a channel. */
export interface AlertPayload {
  title: string
  severity: string
  context: Record<string, unknown>
  triggeredAt: string
}

/**
 * Dispatch an alert to a single channel. Throws on transport failure so the
 * caller can decide whether to swallow (worker: best-effort) or surface
 * (test-send: report to user).
 */
export async function dispatchToChannel(
  channel: AlertChannel,
  payload: AlertPayload,
): Promise<void> {
  switch (channel.type) {
    case "dingtalk":
      return dispatchDingTalk(channel.url, channel.secret, payload)
    case "generic":
      return dispatchGeneric(channel.url, payload)
    default:
      throw new Error(`unknown channel type: ${channel.type}`)
  }
}

/**
 * DingTalk custom-robot webhook. If a sign secret is present, signs the
 * request per DingTalk's spec: timestamp + HMAC-SHA256(secret, "ts\nsecret"),
 * base64 + urlencoded, appended as ?timestamp=&sign=.
 */
async function dispatchDingTalk(
  url: string,
  secret: string | null,
  payload: AlertPayload,
): Promise<void> {
  const ratio = (payload.context.ratio as number | null) ?? null
  const lines = [
    `### 🚨 ${payload.title}`,
    `**Product**: \`${payload.context.productId ?? "-"}\``,
  ]
  if (payload.context.clusterName) {
    lines.push(`**Cluster**: ${payload.context.clusterName} (\`${payload.context.category}\`)`)
  }
  if (payload.context.metric) {
    lines.push(`**Metric**: ${payload.context.metric}`)
  }
  if (payload.context.value !== undefined) {
    lines.push(`**Value**: **${payload.context.value}** (threshold ${payload.context.threshold})`)
  }
  if (payload.context.count24h !== undefined) {
    lines.push(
      `**24h events**: **${payload.context.count24h}** vs baseline ${payload.context.baselineDaily}/day`,
    )
  }
  if (ratio !== null) lines.push(`**Spike**: ${ratio.toFixed(1)}×`)
  lines.push("", `_severity: ${payload.severity} · ${payload.triggeredAt}_`)
  const text = lines.join("\n")

  let finalUrl = url
  if (secret) {
    const timestamp = Date.now().toString()
    const stringToSign = `${timestamp}\n${secret}`
    const sign = encodeURIComponent(
      createHmac("sha256", secret).update(stringToSign).digest("base64"),
    )
    const sep = url.includes("?") ? "&" : "?"
    finalUrl = `${url}${sep}timestamp=${timestamp}&sign=${sign}`
  }

  const res = await fetch(finalUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      msgtype: "markdown",
      markdown: { title: payload.title, text },
    }),
  })
  if (!res.ok) {
    throw new Error(`dingtalk HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`)
  }
  // DingTalk returns 200 with {errcode} even on logical failure
  const body = (await res.json().catch(() => ({}))) as { errcode?: number; errmsg?: string }
  if (body.errcode && body.errcode !== 0) {
    throw new Error(`dingtalk errcode ${body.errcode}: ${body.errmsg ?? ""}`)
  }
}

/** Generic webhook: POST the raw alert payload as JSON. */
async function dispatchGeneric(url: string, payload: AlertPayload): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(`generic webhook HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`)
  }
}
