"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { IconAlert, IconBolt, IconCheck, IconClock } from "@/components/icons"
import {
  createChannel,
  updateChannel,
  deleteChannel,
  testChannel,
  createRule,
  updateRule,
  deleteRule,
  type RuleCondition,
} from "@/app/dashboard/products/[id]/alerts/actions"

export interface Channel {
  id: string
  type: string
  name: string
  url: string
  secret: string | null
  enabled: boolean
}

export interface Rule {
  id: string
  name: string
  condition: RuleCondition
  channels: string[]
  enabled: boolean
  lastTriggeredAt: string | null
}

const RULE_TYPES: Record<RuleCondition["type"], string> = {
  cluster_spike: "差评簇飙升",
  thumbs_down_rate: "差评率过高",
  low_score: "平均分下跌",
  error_rate: "错误率过高",
}

function ruleSummary(c: RuleCondition): string {
  switch (c.type) {
    case "cluster_spike":
      return `24h 簇事件 ≥ ${c.multiplier}× 日均（≥ ${c.min24h} 条）`
    case "thumbs_down_rate":
      return `👎率 > ${(c.threshold * 100).toFixed(0)}% / ${c.windowHours}h（≥ ${c.minEvents} 条）`
    case "low_score":
      return `平均分 < ${c.threshold} / ${c.windowHours}h（≥ ${c.minEvents} 条）`
    case "error_rate":
      return `错误率 > ${(c.threshold * 100).toFixed(0)}% / ${c.windowHours}h（≥ ${c.minEvents} 条）`
  }
}

function maskUrl(url: string): string {
  if (url.length <= 40) return url
  return `${url.slice(0, 32)}…${url.slice(-6)}`
}

const inputCls =
  "w-full rounded-lg border border-border-soft bg-bg-elev-2 px-3 py-2 text-sm placeholder:text-text-quaternary focus:border-border-strong focus:outline-none"
const btnPrimary =
  "rounded-lg bg-gradient-to-r from-accent-from to-accent-to px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
const btnGhost =
  "rounded-lg border border-border-soft bg-bg-elev-3 px-3 py-1.5 text-xs text-text-secondary hover:border-border-strong disabled:opacity-50"

export function AlertConfigPanel({
  productId,
  channels,
  rules,
}: {
  productId: string
  channels: Channel[]
  rules: Rule[]
}) {
  const router = useRouter()
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null)

  const flash = (ok: boolean, msg: string) => {
    setToast({ ok, msg })
    setTimeout(() => setToast(null), 4000)
  }

  return (
    <div className="space-y-8">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-lg border px-4 py-3 text-sm shadow-lg ${
            toast.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-300"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <ChannelsSection
        productId={productId}
        channels={channels}
        onChange={() => router.refresh()}
        flash={flash}
      />
      <RulesSection
        productId={productId}
        rules={rules}
        channels={channels}
        onChange={() => router.refresh()}
        flash={flash}
      />
    </div>
  )
}

// ===================== Channels =====================

function ChannelsSection({
  productId,
  channels,
  onChange,
  flash,
}: {
  productId: string
  channels: Channel[]
  onChange: () => void
  flash: (ok: boolean, msg: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [pending, startTransition] = useTransition()

  const toggle = (ch: Channel) =>
    startTransition(async () => {
      const r = await updateChannel(productId, ch.id, { enabled: !ch.enabled })
      if (!r.ok) flash(false, r.error ?? "更新失败")
      onChange()
    })

  const remove = (ch: Channel) =>
    startTransition(async () => {
      const r = await deleteChannel(productId, ch.id)
      if (!r.ok) flash(false, r.error ?? "删除失败")
      else flash(true, "通道已删除")
      onChange()
    })

  const test = (ch: Channel) =>
    startTransition(async () => {
      const r = await testChannel(ch.id)
      flash(r.ok, r.ok ? `已发送测试消息到「${ch.name}」` : `测试失败：${r.error}`)
    })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <IconBolt size={16} /> 通知通道
        </h2>
        <button className={btnGhost} onClick={() => setAdding((v) => !v)}>
          {adding ? "取消" : "+ 添加通道"}
        </button>
      </div>

      {adding && (
        <ChannelForm
          productId={productId}
          onDone={(ok, msg) => {
            setAdding(false)
            flash(ok, msg)
            onChange()
          }}
        />
      )}

      {channels.length === 0 && !adding ? (
        <p className="rounded-lg border border-dashed border-border-soft px-4 py-6 text-center text-sm text-text-tertiary">
          还没有通知通道。添加一个钉钉或通用 webhook，告警触发时会推送到这里。
        </p>
      ) : (
        <ul className="space-y-2">
          {channels.map((ch) => (
            <li
              key={ch.id}
              className="flex items-center justify-between rounded-lg border border-border-soft bg-bg-elev-2/60 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{ch.name}</span>
                  <span className="rounded bg-bg-elev-3 px-1.5 py-0.5 text-[11px] text-text-tertiary">
                    {ch.type === "dingtalk" ? "钉钉" : "通用 webhook"}
                  </span>
                  {!ch.enabled && (
                    <span className="rounded bg-bg-elev-3 px-1.5 py-0.5 text-[11px] text-text-quaternary">
                      已禁用
                    </span>
                  )}
                </div>
                <div className="mt-0.5 truncate font-mono text-xs text-text-quaternary">
                  {maskUrl(ch.url)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button className={btnGhost} disabled={pending} onClick={() => test(ch)}>
                  测试发送
                </button>
                <button className={btnGhost} disabled={pending} onClick={() => toggle(ch)}>
                  {ch.enabled ? "禁用" : "启用"}
                </button>
                <button
                  className={`${btnGhost} text-red-300`}
                  disabled={pending}
                  onClick={() => remove(ch)}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ChannelForm({
  productId,
  onDone,
}: {
  productId: string
  onDone: (ok: boolean, msg: string) => void
}) {
  const [type, setType] = useState<"dingtalk" | "generic">("dingtalk")
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [secret, setSecret] = useState("")
  const [pending, startTransition] = useTransition()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const r = await createChannel(productId, {
        type,
        name: name.trim(),
        url: url.trim(),
        secret: type === "dingtalk" && secret ? secret : null,
      })
      onDone(r.ok, r.ok ? "通道已添加" : `添加失败：${r.error}`)
    })
  }

  return (
    <form onSubmit={submit} className="mb-4 space-y-3 rounded-lg border border-border-soft bg-bg-elev-2/40 p-4">
      <div className="flex gap-3">
        <select value={type} onChange={(e) => setType(e.target.value as any)} className={inputCls}>
          <option value="dingtalk">钉钉机器人</option>
          <option value="generic">通用 webhook</option>
        </select>
        <input className={inputCls} placeholder="通道名称，如「运维群」" value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      <input className={inputCls} placeholder="Webhook URL" value={url} onChange={(e) => setUrl(e.target.value)} required />
      {type === "dingtalk" && (
        <input
          className={inputCls}
          placeholder="加签 secret（可选，钉钉「加签」安全设置时填）"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
      )}
      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? "保存中…" : "保存通道"}
      </button>
    </form>
  )
}

// ===================== Rules =====================

function RulesSection({
  productId,
  rules,
  channels,
  onChange,
  flash,
}: {
  productId: string
  rules: Rule[]
  channels: Channel[]
  onChange: () => void
  flash: (ok: boolean, msg: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [pending, startTransition] = useTransition()

  const toggle = (r: Rule) =>
    startTransition(async () => {
      const res = await updateRule(productId, r.id, { enabled: !r.enabled })
      if (!res.ok) flash(false, res.error ?? "更新失败")
      onChange()
    })

  const remove = (r: Rule) =>
    startTransition(async () => {
      const res = await deleteRule(productId, r.id)
      if (!res.ok) flash(false, res.error ?? "删除失败")
      else flash(true, "规则已删除")
      onChange()
    })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <IconAlert size={16} /> 告警规则
        </h2>
        <button className={btnGhost} onClick={() => setAdding((v) => !v)}>
          {adding ? "取消" : "+ 添加规则"}
        </button>
      </div>

      {adding && (
        <RuleForm
          channels={channels}
          onSubmit={(data) =>
            startTransition(async () => {
              const res = await createRule(productId, data)
              setAdding(false)
              flash(res.ok, res.ok ? "规则已添加" : `添加失败：${res.error}`)
              onChange()
            })
          }
        />
      )}

      {rules.length === 0 && !adding ? (
        <p className="rounded-lg border border-dashed border-border-soft px-4 py-6 text-center text-sm text-text-tertiary">
          还没有告警规则。
        </p>
      ) : (
        <ul className="space-y-2">
          {rules.map((r) => (
            <li
              key={r.id}
              className="flex items-center justify-between rounded-lg border border-border-soft bg-bg-elev-2/60 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{r.name}</span>
                  <span className="rounded bg-bg-elev-3 px-1.5 py-0.5 text-[11px] text-text-tertiary">
                    {RULE_TYPES[r.condition.type]}
                  </span>
                  {!r.enabled && (
                    <span className="rounded bg-bg-elev-3 px-1.5 py-0.5 text-[11px] text-text-quaternary">
                      已禁用
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-text-tertiary">{ruleSummary(r.condition)}</div>
                <div className="mt-0.5 flex items-center gap-3 text-[11px] text-text-quaternary">
                  <span>{r.channels.length} 个通道</span>
                  {r.lastTriggeredAt && (
                    <span className="flex items-center gap-1">
                      <IconClock size={11} /> 上次触发 {new Date(r.lastTriggeredAt).toLocaleString("zh-CN")}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button className={btnGhost} disabled={pending} onClick={() => toggle(r)}>
                  {r.enabled ? "禁用" : "启用"}
                </button>
                <button
                  className={`${btnGhost} text-red-300`}
                  disabled={pending}
                  onClick={() => remove(r)}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const RULE_DEFAULTS: Record<RuleCondition["type"], RuleCondition> = {
  cluster_spike: { type: "cluster_spike", multiplier: 1.5, min24h: 5 },
  thumbs_down_rate: { type: "thumbs_down_rate", windowHours: 24, threshold: 0.3, minEvents: 10 },
  low_score: { type: "low_score", windowHours: 24, threshold: 3, minEvents: 10 },
  error_rate: { type: "error_rate", windowHours: 24, threshold: 0.1, minEvents: 10 },
}

function RuleForm({
  channels,
  onSubmit,
}: {
  channels: Channel[]
  onSubmit: (data: {
    name: string
    condition: RuleCondition
    channels: string[]
    enabled: boolean
  }) => void
}) {
  const [name, setName] = useState("")
  const [type, setType] = useState<RuleCondition["type"]>("thumbs_down_rate")
  const [cond, setCond] = useState<RuleCondition>(RULE_DEFAULTS.thumbs_down_rate)
  const [selected, setSelected] = useState<string[]>([])

  const changeType = (t: RuleCondition["type"]) => {
    setType(t)
    setCond(RULE_DEFAULTS[t])
  }

  const setField = (k: string, v: number) => setCond((c) => ({ ...c, [k]: v }) as RuleCondition)

  const toggleChannel = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({ name: name.trim(), condition: cond, channels: selected, enabled: true })
  }

  // pct fields are stored 0-1 but shown as %
  const isPct = type === "thumbs_down_rate" || type === "error_rate"

  return (
    <form onSubmit={submit} className="mb-4 space-y-3 rounded-lg border border-border-soft bg-bg-elev-2/40 p-4">
      <div className="flex gap-3">
        <select value={type} onChange={(e) => changeType(e.target.value as RuleCondition["type"])} className={inputCls}>
          {Object.entries(RULE_TYPES).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        <input className={inputCls} placeholder="规则名称" value={name} onChange={(e) => setName(e.target.value)} required />
      </div>

      <div className="grid grid-cols-3 gap-3">
        {type === "cluster_spike" ? (
          <>
            <NumField label="倍数" value={(cond as any).multiplier} step={0.1} onChange={(v) => setField("multiplier", v)} />
            <NumField label="24h 最少事件" value={(cond as any).min24h} onChange={(v) => setField("min24h", v)} />
          </>
        ) : (
          <>
            <NumField label="窗口（小时）" value={(cond as any).windowHours} onChange={(v) => setField("windowHours", v)} />
            <NumField
              label={isPct ? "阈值（%）" : "阈值（分）"}
              value={isPct ? Math.round((cond as any).threshold * 100) : (cond as any).threshold}
              step={isPct ? 1 : 0.1}
              onChange={(v) => setField("threshold", isPct ? v / 100 : v)}
            />
            <NumField label="最少事件" value={(cond as any).minEvents} onChange={(v) => setField("minEvents", v)} />
          </>
        )}
      </div>

      <div>
        <div className="mb-1.5 text-xs text-text-tertiary">推送到通道（多选）</div>
        {channels.length === 0 ? (
          <p className="text-xs text-text-quaternary">先添加通道再关联。</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {channels.map((ch) => (
              <button
                type="button"
                key={ch.id}
                onClick={() => toggleChannel(ch.id)}
                className={`rounded-md border px-3 py-1 text-xs ${
                  selected.includes(ch.id)
                    ? "border-accent-from/40 bg-accent-from/10 text-accent-from"
                    : "border-border-soft bg-bg-elev-3 text-text-secondary hover:border-border-strong"
                }`}
              >
                {ch.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <button type="submit" className={btnPrimary}>保存规则</button>
    </form>
  )
}

function NumField({
  label,
  value,
  step = 1,
  onChange,
}: {
  label: string
  value: number
  step?: number
  onChange: (v: number) => void
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-text-tertiary">{label}</span>
      <input
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={inputCls}
      />
    </label>
  )
}
