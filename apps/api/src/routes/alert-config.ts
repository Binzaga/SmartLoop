import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { and, desc, eq, inArray } from "drizzle-orm"
import { db, schema } from "../db/client"
import { adminAuth } from "../middleware/admin-auth"
import { dispatchToChannel } from "../lib/alert-dispatch"

// ===== condition schema (discriminated union) =====
const ConditionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("cluster_spike"),
    multiplier: z.number().positive(),
    min24h: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("thumbs_down_rate"),
    windowHours: z.number().int().positive(),
    threshold: z.number().min(0).max(1),
    minEvents: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("low_score"),
    windowHours: z.number().int().positive(),
    threshold: z.number().min(0).max(5),
    minEvents: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("error_rate"),
    windowHours: z.number().int().positive(),
    threshold: z.number().min(0).max(1),
    minEvents: z.number().int().nonnegative(),
  }),
])

const ChannelCreateSchema = z.object({
  type: z.enum(["dingtalk", "generic"]),
  name: z.string().min(1).max(120),
  url: z.string().url().max(2000),
  secret: z.string().max(500).optional().nullable(),
  enabled: z.boolean().optional(),
})

const ChannelUpdateSchema = ChannelCreateSchema.partial()

const RuleCreateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(500).optional(),
  condition: ConditionSchema,
  channels: z.array(z.string().uuid()).default([]),
  enabled: z.boolean().optional(),
})

const RuleUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(500).optional(),
  condition: ConditionSchema.optional(),
  channels: z.array(z.string().uuid()).optional(),
  enabled: z.boolean().optional(),
})

async function productExists(id: string): Promise<boolean> {
  const rows = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(eq(schema.products.id, id))
    .limit(1)
  return rows.length > 0
}

/** Verify every channel id belongs to the given product. Returns invalid ids. */
async function validateChannelOwnership(
  productId: string,
  channelIds: string[],
): Promise<string[]> {
  if (channelIds.length === 0) return []
  const rows = await db
    .select({ id: schema.alertChannels.id })
    .from(schema.alertChannels)
    .where(
      and(
        eq(schema.alertChannels.productId, productId),
        inArray(schema.alertChannels.id, channelIds),
      ),
    )
  const owned = new Set(rows.map((r) => r.id))
  return channelIds.filter((id) => !owned.has(id))
}

export async function alertConfigRoutes(app: FastifyInstance) {
  app.addHook("preHandler", adminAuth)

  // ============ CHANNELS ============

  // List channels for a product
  app.get<{ Params: { id: string } }>(
    "/admin/products/:id/alert-channels",
    async (req) => {
      const rows = await db
        .select()
        .from(schema.alertChannels)
        .where(eq(schema.alertChannels.productId, req.params.id))
        .orderBy(desc(schema.alertChannels.createdAt))
      // mask secret in list response
      return { channels: rows.map((r) => ({ ...r, secret: r.secret ? "***" : null })) }
    },
  )

  // Create channel
  app.post<{ Params: { id: string } }>(
    "/admin/products/:id/alert-channels",
    async (req, reply) => {
      if (!(await productExists(req.params.id))) {
        reply.code(404)
        return { error: "product not found" }
      }
      const parsed = ChannelCreateSchema.safeParse(req.body)
      if (!parsed.success) {
        reply.code(400)
        return { error: "invalid channel", issues: parsed.error.issues }
      }
      const [row] = await db
        .insert(schema.alertChannels)
        .values({
          productId: req.params.id,
          type: parsed.data.type,
          name: parsed.data.name,
          url: parsed.data.url,
          secret: parsed.data.secret ?? null,
          enabled: parsed.data.enabled ?? true,
        })
        .returning({ id: schema.alertChannels.id })
      return { ok: true, channelId: row.id }
    },
  )

  // Update channel
  app.patch<{ Params: { cid: string } }>(
    "/admin/alert-channels/:cid",
    async (req, reply) => {
      const parsed = ChannelUpdateSchema.safeParse(req.body)
      if (!parsed.success) {
        reply.code(400)
        return { error: "invalid channel", issues: parsed.error.issues }
      }
      const patch: Record<string, unknown> = { updatedAt: new Date() }
      for (const k of ["type", "name", "url", "enabled"] as const) {
        if (parsed.data[k] !== undefined) patch[k] = parsed.data[k]
      }
      // secret: only overwrite if explicitly provided and not the masked sentinel
      if (parsed.data.secret !== undefined && parsed.data.secret !== "***") {
        patch.secret = parsed.data.secret
      }
      const updated = await db
        .update(schema.alertChannels)
        .set(patch)
        .where(eq(schema.alertChannels.id, req.params.cid))
        .returning({ id: schema.alertChannels.id })
      if (updated.length === 0) {
        reply.code(404)
        return { error: "channel not found" }
      }
      return { ok: true }
    },
  )

  // Delete channel
  app.delete<{ Params: { cid: string } }>(
    "/admin/alert-channels/:cid",
    async (req, reply) => {
      const deleted = await db
        .delete(schema.alertChannels)
        .where(eq(schema.alertChannels.id, req.params.cid))
        .returning({ id: schema.alertChannels.id })
      if (deleted.length === 0) {
        reply.code(404)
        return { error: "channel not found" }
      }
      return { ok: true }
    },
  )

  // Test-send to a channel
  app.post<{ Params: { cid: string } }>(
    "/admin/alert-channels/:cid/test",
    async (req, reply) => {
      const rows = await db
        .select()
        .from(schema.alertChannels)
        .where(eq(schema.alertChannels.id, req.params.cid))
        .limit(1)
      if (rows.length === 0) {
        reply.code(404)
        return { error: "channel not found" }
      }
      const ch = rows[0]
      try {
        await dispatchToChannel(
          { id: ch.id, type: ch.type, name: ch.name, url: ch.url, secret: ch.secret },
          {
            title: "SmartLoop 测试告警",
            severity: "info",
            context: {
              productId: ch.productId,
              metric: "test",
              note: "这是一条来自 SmartLoop 的测试消息，收到说明通道配置正确。",
            },
            triggeredAt: new Date().toISOString(),
          },
        )
        return { ok: true }
      } catch (err) {
        reply.code(502)
        return { ok: false, error: (err as Error).message }
      }
    },
  )

  // ============ RULES ============

  // List rules for a product
  app.get<{ Params: { id: string } }>(
    "/admin/products/:id/alert-rules",
    async (req) => {
      const rows = await db
        .select()
        .from(schema.alertRules)
        .where(eq(schema.alertRules.productId, req.params.id))
        .orderBy(desc(schema.alertRules.createdAt))
      return { rules: rows }
    },
  )

  // Create rule
  app.post<{ Params: { id: string } }>(
    "/admin/products/:id/alert-rules",
    async (req, reply) => {
      if (!(await productExists(req.params.id))) {
        reply.code(404)
        return { error: "product not found" }
      }
      const parsed = RuleCreateSchema.safeParse(req.body)
      if (!parsed.success) {
        reply.code(400)
        return { error: "invalid rule", issues: parsed.error.issues }
      }
      const invalid = await validateChannelOwnership(req.params.id, parsed.data.channels)
      if (invalid.length > 0) {
        reply.code(400)
        return { error: "channels not owned by this product", invalid }
      }
      const [row] = await db
        .insert(schema.alertRules)
        .values({
          productId: req.params.id,
          name: parsed.data.name,
          description: parsed.data.description,
          condition: parsed.data.condition,
          channels: parsed.data.channels,
          enabled: parsed.data.enabled ?? true,
        })
        .returning({ id: schema.alertRules.id })
      return { ok: true, ruleId: row.id }
    },
  )

  // Update rule
  app.patch<{ Params: { rid: string } }>(
    "/admin/alert-rules/:rid",
    async (req, reply) => {
      const parsed = RuleUpdateSchema.safeParse(req.body)
      if (!parsed.success) {
        reply.code(400)
        return { error: "invalid rule", issues: parsed.error.issues }
      }
      const existing = await db
        .select({ id: schema.alertRules.id, productId: schema.alertRules.productId })
        .from(schema.alertRules)
        .where(eq(schema.alertRules.id, req.params.rid))
        .limit(1)
      if (existing.length === 0) {
        reply.code(404)
        return { error: "rule not found" }
      }
      if (parsed.data.channels) {
        const invalid = await validateChannelOwnership(
          existing[0].productId,
          parsed.data.channels,
        )
        if (invalid.length > 0) {
          reply.code(400)
          return { error: "channels not owned by this product", invalid }
        }
      }
      const patch: Record<string, unknown> = { updatedAt: new Date() }
      for (const k of ["name", "description", "condition", "channels", "enabled"] as const) {
        if (parsed.data[k] !== undefined) patch[k] = parsed.data[k]
      }
      await db
        .update(schema.alertRules)
        .set(patch)
        .where(eq(schema.alertRules.id, req.params.rid))
      return { ok: true }
    },
  )

  // Delete rule
  app.delete<{ Params: { rid: string } }>(
    "/admin/alert-rules/:rid",
    async (req, reply) => {
      const deleted = await db
        .delete(schema.alertRules)
        .where(eq(schema.alertRules.id, req.params.rid))
        .returning({ id: schema.alertRules.id })
      if (deleted.length === 0) {
        reply.code(404)
        return { error: "rule not found" }
      }
      return { ok: true }
    },
  )

  // ============ GLOBAL ============

  // List all rules across products (for /dashboard/alerts)
  app.get("/admin/alert-rules", async () => {
    const rules = await db
      .select({
        id: schema.alertRules.id,
        productId: schema.alertRules.productId,
        name: schema.alertRules.name,
        condition: schema.alertRules.condition,
        channels: schema.alertRules.channels,
        enabled: schema.alertRules.enabled,
        lastTriggeredAt: schema.alertRules.lastTriggeredAt,
      })
      .from(schema.alertRules)
      .orderBy(schema.alertRules.productId)
    const channelCounts = await db
      .select({ productId: schema.alertChannels.productId, id: schema.alertChannels.id })
      .from(schema.alertChannels)
    const channelsByProduct: Record<string, number> = {}
    for (const c of channelCounts) {
      channelsByProduct[c.productId] = (channelsByProduct[c.productId] ?? 0) + 1
    }
    return { rules, channelsByProduct }
  })
}
