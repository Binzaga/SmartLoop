# 工作报告 · 2026-06-01

> 本次会话从「本地拉起项目」开始，扩展为「路演数据准备 + 告警配置功能开发」。
> 分支：`feat/alert-config-ui`（未合并 main）

---

## 1. 本地环境拉起

在 macOS + ServBay 环境把项目跑起来，绕开了 README 的标准依赖：

| 项 | 决策 |
|---|---|
| 数据库 | 用 ServBay 自带 Postgres（5432），**跳过 docker-compose** |
| Redis | 代码仅声明 URL 未实际引用，**忽略** |
| 运行时 | 安装 bun 1.3.14 |
| 数据库 | 建 `smartloop` 库 + 跑迁移 |
| 配置 | 补 `.env` 缺失的 `ADMIN_TOKEN`（迁移会校验） |

**修复的 bug**：Web 默认连 API 的 `8088`，但 API 实际监听 `8080`。新增 `apps/web/.env.local` 指向 8080 —— 这是注册账号时报 `fetch failed` 的根因。

运行态：API（含 judge/cluster/alert/replay 四 worker）:8080，Web :3001。

---

## 2. 对照路书的完成情况

> ✅ 本会话完成 / ❌ 未做（维持路书原状）

### 路书「🚧 进行中 (Day 2-5)」

| 路书项 | 会话前 | 现在 |
|---|---|---|
| cluster 自动聚类 MVP | 代码在但 **0 簇**（judge 未跑） | ✅ **10 个簇**（judge 通了带出 tag） |
| 钉钉告警 webhook | env 单 webhook、worker 未读规则表 | ✅ **大幅超额**（见第 4 节） |
| 产品详情页 / 事件详情页 | 已存在 | 未动 |

### 路书「📋 路演前必做 (Day 6)」—— 基本清空

| 路书项 | 目标 | 现在 |
|---|---|---|
| Seed event 数据 | ≥200 events + 30 feedback | ✅ **212 events + 190 feedback** |
| 创建第 2、3 个产品 | 3 个 | ✅ demo-chatbot / zh-rag / ai-translate |
| 5 分钟 demo 脚本 | 有 | ✅ `docs/DEMO_SCRIPT.md` |
| 预生成 bad case cluster | 有 | ✅ 10 簇（too_short / off_topic / hallucination …） |
| prompt 变更→回归→通过率 | 跑通全链路 | ✅ replay 1 次，**pass rate 0% → 100%** |
| systemd 化 | 待办 | ❌ 未动（service 文件路书称已有） |
| `/var/log/smartloop/` | 待办 | ❌ 日志仍在 `/tmp/smartloop-logs/` |
| nginx rate limit | 待办 | ❌ 未动 |

### 路书「📋 M1-M3（本应路演后）」—— 告警整块被提前做

| 路书项 | 现在 |
|---|---|
| **多通道告警**（钉钉 / webhook） | ✅ **提前做**：钉钉（加签）+ 通用 webhook |
| **告警规则 DSL**（metric > threshold for window） | ✅ **提前做**：4 类规则可配阈值 + 窗口 |
| 告警值班轮换 / 静默抑制 | ❌ 明确划 v2 |
| Python / PHP SDK | ❌ 仍只有 `sdk-node` |
| judge 校准集 / 多模型投票 / 幻觉回查 | ❌ 未做 |
| 真聚类（bge-m3 + Milvus + DBSCAN） | ❌ 未做，仍是 tag 映射 |
| Prompt 版本 UI / diff / A/B | ❌ 未做 |
| Golden case 管理 UI | ❌ 未做（数据有 20 条，无 UI） |

### 路书「工程化补强」

| 路书项 | 现在 |
|---|---|
| GitHub Actions CI | ✅ workflow 文件已从 templates 启用（待 push 才生效） |
| 单元 / E2E 测试 | ❌ 全仓库 0 个测试文件 |
| 压测 / 日志聚合 / 监控 | ❌ 未做 |

---

## 3. 数据与模型现状

- 产品：3 个
- 事件：212 条，**全部判分完成**（judge: qwen3-max）
- feedback：190 条
- clusters：10 个
- golden_cases：20 条
- replay_runs：1 次（0% → 100%）

LLM 配置：
- `JUDGE_MODEL = qwen3-max`
- `PRIMARY_MODEL = qwen-plus-latest`
- 已有 212 条保留原 qwen-max 评分（按要求不重判）

---

## 4. 新功能：按项目配置告警（本会话主体）

经完整设计评审后实现。设计文档见 `docs/superpowers/specs/2026-06-01-alert-config-ui-design.md`。

### 关键设计决策

| 决策点 | 选择 |
|---|---|
| 范围 | 完整版：多通道 + 多规则 + 项目隔离 |
| 数据模型 | 方案 B：通道独立表 `alert_channels` + 规则引用 |
| UI 位置 | 全局页 + 产品详情页入口 |
| 通道 | 钉钉（保留并补 HMAC 加签）+ 通用 webhook |
| 规则类型 | 4 类：簇飙升 / 差评率 / 低分 / 错误率 |

### 后端

- `alert_channels` 表 + 迁移 `0004`；复用 `alert_rules`（`channels` jsonb 存 channel id 数组）
- CRUD API：通道增删改 + test-send + 规则增删改 + 全局列表，zod discriminated-union 校验 condition
- **项目隔离**：规则只能引用本产品的通道（跨产品引用返回 400）
- 重写 `alert-worker`：加载启用规则 → 按 type 求值（4 类）→ 命中写 alerts 表 + 派发到规则关联通道 → firing 去重
- 共享派发库 `lib/alert-dispatch.ts`：钉钉支持加签 secret、通用 webhook 发原始 JSON

### 前端

- `/dashboard/products/[id]/alerts`：通道区（增删改 / 启停 / 测试发送 toast / URL 脱敏）+ 规则区（类型驱动动态参数表单 + 多选关联通道）
- `/dashboard/alerts`：全局 —— 最近触发 feed + 按产品分组的规则/通道概况 + 深链
- 产品详情页头部「告警配置」入口
- 实现：client component + Next.js server action 调 `adminFetch`（转发 session cookie，token 不出服务端）

### 验证（全部实跑）

- API CRUD（admin token + cookie 两条鉴权路径）✅
- test-send 真实派发到 httpbin ✅
- worker：造规则 → 触发 1 条 → 落库 → 派发 → 二次触发 dedup=0 ✅
- 项目隔离：跨产品引用通道被 400 ✅
- `tsc --noEmit` 无错 + `next build` 通过（两个新路由注册）✅
- 两个新页面带真实 session 渲染 HTTP 200 + 文案正确 ✅
- 仅 cookie 的写链路（server action 机制）：建→测→删 无残留 ✅

---

## 5. 分支提交

`feat/alert-config-ui`（基于 main）：

```
docs:        alert config UI design spec  (含 CI workflows 启用)
feat(api):   per-product alert channels + rules backend
feat(web):   per-product alert config UI + global alerts page
docs:        本报告 + DEMO_SCRIPT.md
```

---

## 6. 未闭合事项

1. **告警功能浏览器端实操** —— server action 表单提交的浏览器点击未验证（curl 已验证底层路径）；建议登录后配真钉钉机器人点「测试发送」
2. **CI 未 push** —— workflow 文件已启用，push 后 badge 才生效（PAT 需 `workflow` scope）
3. **路演前部署项未做**：systemd 化 / 日志切到 `/var/log/` / nginx rate limit
4. **本分支未合 main**（按要求保留）
