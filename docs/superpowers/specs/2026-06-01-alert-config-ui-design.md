# 告警配置 UI · 设计文档

> 让用户在前端按项目配置告警通道和规则。多通道、多规则、项目隔离。
> 状态：已批准 · 2026-06-01

## 背景

当前告警链路（`apps/api/src/workers/alert-worker.ts`）：

- 一条 hardcode 的 "cluster spike" 规则
- 读 env 单一 `DINGTALK_WEBHOOK_URL`，全产品共享
- `alert_rules` 表已存在（含 `product_id` / `condition` jsonb / `channels` jsonb / `enabled`），但 worker 实际没读它

目标：把已设计好的 schema 接到 UI，让每个产品独立配置告警通道（钉钉 / 通用 webhook）和多种规则。

## 范围（已确认）

- **UI**：`/dashboard/alerts` 全局视图 + 产品详情页「告警」Tab
- **通道**：钉钉（沿用现有 Markdown 卡片，补加签）+ 通用 webhook（POST 原始 JSON）
- **规则**：cluster_spike / thumbs_down_rate / low_score / error_rate（4 种）
- **核心约束**：项目隔离 —— 每个产品独立配置通道和规则

## 数据模型

### 新增 `alert_channels` 表（Drizzle 迁移）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid pk default gen_random_uuid() | |
| product_id | text not null FK→products ON DELETE CASCADE | 项目隔离 |
| type | text not null | `dingtalk` \| `generic` |
| name | text not null | 人类标签，如「运维钉钉群」 |
| url | text not null | webhook 地址 |
| secret | text null | 钉钉加签 secret（可选） |
| enabled | boolean not null default true | |
| created_at | timestamptz not null default now() | |
| updated_at | timestamptz not null default now() | |

索引：`(product_id, enabled)`

### 复用 `alert_rules`（不改 schema）

- `channels` jsonb：改存 **channel id 数组** `["uuid", ...]`
- `condition` jsonb：存规则参数（见下）

## condition schema

```ts
type Condition =
  | { type: "cluster_spike";    multiplier: number; min24h: number }
  | { type: "thumbs_down_rate"; windowHours: number; threshold: number; minEvents: number }
  | { type: "low_score";        windowHours: number; threshold: number; minEvents: number }
  | { type: "error_rate";       windowHours: number; threshold: number; minEvents: number }
```

各规则触发语义：

- **cluster_spike**：某 cluster 24h 事件数 ≥ `multiplier` × 前 7 日日均，且 24h ≥ `min24h`
- **thumbs_down_rate**：过去 `windowHours` 小时 👎率 > `threshold`（0–1），且事件数 ≥ `minEvents`
- **low_score**：过去 `windowHours` 小时 avg overall < `threshold`（0–5），且已判分事件数 ≥ `minEvents`
- **error_rate**：过去 `windowHours` 小时 (error+timeout) 占比 > `threshold`（0–1），且事件数 ≥ `minEvents`

## API 接口（全部 adminAuth）

```
通道 CRUD
  GET    /admin/products/:id/alert-channels
  POST   /admin/products/:id/alert-channels        body: {type,name,url,secret?,enabled?}
  PATCH  /admin/alert-channels/:cid                body: 部分字段
  DELETE /admin/alert-channels/:cid
  POST   /admin/alert-channels/:cid/test           → 发一条样例告警，返回 {ok, error?}

规则 CRUD
  GET    /admin/products/:id/alert-rules
  POST   /admin/products/:id/alert-rules           body: {name,condition,channels[],enabled?}
  PATCH  /admin/alert-rules/:rid                   body: 部分字段
  DELETE /admin/alert-rules/:rid

全局视图
  GET    /admin/alert-rules                        → 跨产品列规则（给 /dashboard/alerts）
  GET    /admin/dashboard/alerts                   → 已存在，列已触发告警
```

校验：用 zod 按 `condition.type` discriminated union 校验参数；`channels` 数组里的 id 必须属于同一 product。

## Worker 改造（alert-worker.ts）

- 加载所有 `enabled` 的 `alert_rules`（跨产品）
- 按 `condition.type` switch 求值：
  - `cluster_spike`：复用现有 SQL
  - `thumbs_down_rate` / `low_score` / `error_rate`：新增按 product + 时间窗的聚合查询
- 命中且无同 context 未关闭（firing）告警时 → 写 alerts 表 + 派发到 rule.channels 引用的所有启用通道
- 派发抽象：

```ts
async function dispatch(channel: AlertChannel, alert: { title, context }) {
  switch (channel.type) {
    case "dingtalk": return dispatchDingTalk(channel.url, channel.secret, title, context)
    case "generic":  return dispatchGeneric(channel.url, alert)
  }
}
```

- `dispatchDingTalk` 复用现有 Markdown 卡片格式，**补上加签**：有 secret 时，按钉钉规范计算 `timestamp` + HMAC-SHA256 sign 拼到 URL
- `dispatchGeneric`：POST 原始 JSON `{ title, severity, context, triggeredAt }`
- **兜底策略**：迁移时给现有产品各 seed 一条默认 `cluster_spike` 规则（multiplier=1.5, min24h=1），不再依赖 env 单 webhook

## 前端

### 页面 A — 产品详情页「告警」Tab

`/dashboard/products/[id]` 加 Tab/区块，上下两段：

**通道区**
- 卡片列表：`name`、type 徽章、URL 脱敏、启用开关
- 「+ 添加通道」→ 表单：类型下拉（钉钉/通用）、名称、URL、secret（钉钉时显示）
- 每卡「测试发送」按钮 → 调 `/test` → toast

**规则区**
- 列表：规则名、类型徽章、阈值摘要、关联通道数、启用开关、最近触发时间
- 「+ 添加规则」→ 表单：类型下拉（4 选 1）→ 动态参数字段 → 多选关联通道（限本产品）

### 页面 B — 全局 `/dashboard/alerts`

- 顶部：最近触发告警 feed（复用 `/admin/dashboard/alerts`）
- 下方：按产品分组列规则数 / 通道数 / 启用状态，每行「配置 →」跳产品告警 Tab

### 交互实现

- client component + Next.js server action → server action 内调 `adminFetch`（支持 POST/PATCH/DELETE，已转发 session cookie）
- 提交后 `revalidatePath` 刷新；测试发送 server action 返回结果给 toast
- 沿用现有自研视觉组件（`BrandMark` 等），不引第三方 UI 库

## 不做（YAGNI · v2）

- Slack / 飞书 / 企微原生（通用 webhook 已可兜底）
- 告警静默 / 抑制 / 升级 / 值班轮换
- 严重度路由（critical→全通道）
- 规则生效时段

## 测试策略

代码库当前零测试基础设施。鉴于路演时间线，本特性以 **运行真实接口验证** 为主：

- 后端：用 curl 跑通每个 CRUD + test-send，校验 DB 落库
- worker：手动插入触发条件的数据 + 调 `POST /admin/alert/run` 看告警触发 + 派发
- 前端：浏览器实操配置 + 测试发送
- 条件求值逻辑（pure function）若时间允许，补一个 `.test.ts`（高价值、低成本）

## 验收标准

1. 能在产品详情页加/删/改/启停 通道，钉钉通道「测试发送」能在钉钉群收到卡片
2. 能加/删/改/启停 规则，4 种类型都能配
3. worker 按配置的规则触发告警，派发到规则关联的所有启用通道
4. `/dashboard/alerts` 全局页能看到所有产品的规则/通道概况 + 最近告警
5. 项目隔离：A 产品的通道不出现在 B 产品的可选列表里
