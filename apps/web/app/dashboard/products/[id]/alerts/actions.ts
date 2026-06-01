"use server"

import { revalidatePath } from "next/cache"
import { adminFetch } from "@/lib/api"

export interface ActionResult {
  ok: boolean
  error?: string
}

/** Wrap an adminFetch mutation, normalising thrown errors into a result. */
async function run(productId: string, fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn()
    revalidatePath(`/dashboard/products/${productId}/alerts`)
    revalidatePath(`/dashboard/alerts`)
    return { ok: true }
  } catch (err) {
    // adminFetch throws "API <path> failed <status>: <body>"; surface the body.
    const msg = (err as Error).message
    const m = /:\s*(\{.*\})\s*$/.exec(msg)
    if (m) {
      try {
        const parsed = JSON.parse(m[1]) as { error?: string }
        if (parsed.error) return { ok: false, error: parsed.error }
      } catch {
        /* fall through */
      }
    }
    return { ok: false, error: msg }
  }
}

// ===== channels =====

export interface ChannelInput {
  type: "dingtalk" | "generic"
  name: string
  url: string
  secret?: string | null
  enabled?: boolean
}

export async function createChannel(
  productId: string,
  data: ChannelInput,
): Promise<ActionResult> {
  return run(productId, () =>
    adminFetch(`/admin/products/${productId}/alert-channels`, {
      method: "POST",
      body: data,
    }),
  )
}

export async function updateChannel(
  productId: string,
  channelId: string,
  data: Partial<ChannelInput>,
): Promise<ActionResult> {
  return run(productId, () =>
    adminFetch(`/admin/alert-channels/${channelId}`, { method: "PATCH", body: data }),
  )
}

export async function deleteChannel(
  productId: string,
  channelId: string,
): Promise<ActionResult> {
  return run(productId, () =>
    adminFetch(`/admin/alert-channels/${channelId}`, { method: "DELETE" }),
  )
}

/** Test-send: returns ok/error WITHOUT revalidating (no state change). */
export async function testChannel(channelId: string): Promise<ActionResult> {
  try {
    await adminFetch(`/admin/alert-channels/${channelId}/test`, { method: "POST" })
    return { ok: true }
  } catch (err) {
    const msg = (err as Error).message
    const m = /:\s*(\{.*\})\s*$/.exec(msg)
    if (m) {
      try {
        const parsed = JSON.parse(m[1]) as { error?: string }
        if (parsed.error) return { ok: false, error: parsed.error }
      } catch {
        /* fall through */
      }
    }
    return { ok: false, error: msg }
  }
}

// ===== rules =====

export type RuleCondition =
  | { type: "cluster_spike"; multiplier: number; min24h: number }
  | { type: "thumbs_down_rate"; windowHours: number; threshold: number; minEvents: number }
  | { type: "low_score"; windowHours: number; threshold: number; minEvents: number }
  | { type: "error_rate"; windowHours: number; threshold: number; minEvents: number }

export interface RuleInput {
  name: string
  description?: string
  condition: RuleCondition
  channels: string[]
  enabled?: boolean
}

export async function createRule(productId: string, data: RuleInput): Promise<ActionResult> {
  return run(productId, () =>
    adminFetch(`/admin/products/${productId}/alert-rules`, { method: "POST", body: data }),
  )
}

export async function updateRule(
  productId: string,
  ruleId: string,
  data: Partial<RuleInput>,
): Promise<ActionResult> {
  return run(productId, () =>
    adminFetch(`/admin/alert-rules/${ruleId}`, { method: "PATCH", body: data }),
  )
}

export async function deleteRule(productId: string, ruleId: string): Promise<ActionResult> {
  return run(productId, () =>
    adminFetch(`/admin/alert-rules/${ruleId}`, { method: "DELETE" }),
  )
}
