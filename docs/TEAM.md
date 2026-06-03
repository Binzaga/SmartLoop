# 团队分工与技术路线

> 3 人小团队 · **模块化(垂直)所有权** · 不分前后端

**面向**:SmartLoop 团队成员(你 · Engineer A · Engineer B)
**目标**:每个人清楚自己**端到端拥有什么模块**、6 个月的演进、和怎么协作
**最后更新**:2026-05-20

---

## TL;DR

| 角色 | 拥有的模块(端到端 = API + DB + Worker + UI) | 不做什么 |
|---|---|---|
| **你**(PM / 方向) | 产品 / 战略 / GTM / 社区 / 路线图 / 对外发声 | 不写业务代码;不干涉模块实现 |
| **Engineer A** · Quality Engine | **数据进来 → 出洞察** —— SDK · Ingest · Judge · Cluster · Alert | 不主导产品方向;不擅自改用户面 UI 风格 |
| **Engineer B** · Quality UX | **看见问题 → 修了它** —— Dashboard · 详情页 · Replay 沙箱 · Auth · Marketing | 不擅自改 Judge prompt / Alert 规则;不动检测侧 worker |

**核心原则**:**每个模块由一个人完整拥有(API + DB + Worker + UI)**。
能让一个人决定的事,绝不开会 111。

---

## 1. 模块边界与所有权

### 1.1 你 — Product / Strategy Lead

**你拥有的决定权**:
- 产品愿景 + 路线图优先级
- "做不做某 feature" 的最终拍板
- 对外品牌 / 内容 / 演讲 / 路演
- 社区互动(Issue / Discussion 第一回应,然后转给对应 module owner)
- 业务方关系(CRM Claw / HelpKnow 团队)
- 商业化策略(Cloud 时机、定价、Enterprise 节奏)

**你不该做的事**:
- ❌ 写业务代码(除非紧急 hotfix)
- ❌ 干涉模块实现细节(schema 设计 / 组件选择 / worker prompt)
- ❌ 越级 review(让 A review B 模块的代码会出问题)

**你的日常 30-60 分钟节奏**:
- 上午:回 Issue / Discord 评论(SLA 24 小时)
- 中午:写一段内容(Dev.to / 知乎 / Twitter)
- 下午:review 两个模块的 demo,看进度
- 每周一晚:写一封 "上周做了什么 + 下周做什么" 给团队

### 1.2 Engineer A — Quality Engine(检测侧)

**口号**:"数据进来 → 出洞察"

**完整拥有的模块**:

| 模块 | 包括 | 文件位置 |
|---|---|---|
| **SDK + Ingest** | `@smartloop/sdk` Node 包 · 未来 Python/PHP/Go SDK · `POST /v1/events*` 上报 · 批量 | `packages/sdk-node/` · `apps/api/src/routes/events.ts` |
| **Judge** | LLM-as-Judge worker · prompt 工程 · 模型路由(DashScope/OpenAI/Anthropic)· 评分校准 | `apps/api/src/services/judge.ts` · `apps/api/src/workers/judge-worker.ts` |
| **Cluster** | Cluster worker · 自动归类 · 未来 embedding + DBSCAN · cluster name 生成 | `apps/api/src/workers/cluster-worker.ts` |
| **Alert** | Alert worker · 钉钉/Slack/Telegram/飞书 · webhook 框架 · 规则引擎 · 静默/抑制 | `apps/api/src/workers/alert-worker.ts` |

**端到端**包括:
- 数据库 schema 中**与上述模块相关的表**(events / clusters / alerts / alert_rules)
- 这些模块所需的 admin 配置 UI(比如告警规则配置页、Judge 模型选择页)
- 这些模块的 documentation(`docs/JUDGE.md`、`docs/CLUSTER.md` 等)

**决定权**:
- Judge prompt / Cluster 算法 / Alert 规则 → 自己决定
- Schema 新增涉及检测侧的表 → 自己决定,**事后通知** Engineer B
- 加新 LLM 提供商 / 评分维度 → 自己决定,**告知** Engineer B(可能影响 UI 展示)

**KPI**(M1-M3):
- Judge 准确率 ≥ 85%(校准集对比人类标注)
- Worker 不漏 tick / 无积压 > 1 min
- Alert 误报率 < 5%
- Python SDK 接入示例可跑通(M2)

### 1.3 Engineer B — Quality UX(迭代侧)

**口号**:"看见问题 → 修了它"

**完整拥有的模块**:

| 模块 | 包括 | 文件位置 |
|---|---|---|
| **Dashboard 总览** | 跨产品健康分 · KPI · 实时事件流 · Spotlight · 搜索 | `apps/web/app/dashboard/page.tsx` |
| **Product / Event 详情** | 产品详情页 · 事件详情页 · cluster 详情页 · trends | `apps/web/app/dashboard/products/`、`dashboard/events/` |
| **Replay 沙箱** | Replay API + worker + 表单 + 结果页 + iterate 流程 | `apps/api/src/routes/replay.ts` · `apps/api/src/workers/replay-worker.ts` · `apps/web/app/dashboard/.../replays/` |
| **Auth + 团队** | 登录 · 注册 · 会话 · multi-tenant · team management · invites | `apps/api/src/routes/auth.ts` · `apps/web/app/login/`、`/dashboard/layout.tsx` |
| **Marketing + i18n** | 营销页 · pricing · docs site · 中英切换 · cloud landing | `apps/web/app/page.tsx` · `apps/web/lib/i18n.ts` |

**端到端**包括:
- 数据库 schema 中**与上述模块相关的表**(users / sessions / replay_runs / orgs / products)
- 这些模块所需的 API 端点(Auth · Replay · Dashboard 聚合)
- 设计系统组件 / Tailwind 主题 / 动画规范
- 这些模块的 documentation

**决定权**:
- 组件设计 / 样式 / 动画 / 交互 → 自己决定
- 页面布局 / 信息架构 → 自己决定
- Replay 算法细节(模型选择 / prompt 处理)→ 自己决定
- Auth 流程(OAuth/SSO 集成等)→ 自己决定
- 引入新前端库 → 自己决定,PR 里说明 trade-off

**KPI**(M1-M3):
- Landing LCP < 2s · Dashboard 首屏 < 1s
- Replay 单次跑完成时间(10 条事件)< 90s · 成功率 > 95%
- Mobile responsive 全部页面(M2)
- Auth 流程注册/登录无 5xx(M1)

---

## 2. 6 个月每模块路线

### 🟦 Engineer A · Quality Engine 路线

| 月 | 主线 | 关键交付 |
|---|---|---|
| **M1**(6 月) | **可靠性 + Python SDK** | systemd 化(已完成)· API rate limit · Python SDK(pip install)· Colab notebook · CI/CD 启用 |
| **M2**(7 月) | **多语言 SDK + LangChain** | PHP SDK 起手 · LangChain `CallbackHandler` · LlamaIndex callback · Vercel AI SDK middleware |
| **M3**(8 月) | **真聚类引擎** | Milvus 集成 · bge-m3 向量化 · DBSCAN · LLM 自动 cluster name · 根因推断 |
| **M4**(9 月) | **多通道告警** | Slack / Telegram / 飞书 / 自定义 webhook · 告警规则 DSL · 静默/抑制 · 告警值班轮换 |
| **M5**(10 月) | **Judge 校准 + 多模型** | Judge 校准集(50 人工标注)· 多模型 judge 投票 · 幻觉正则检测 · prompt 自动优化 |
| **M6**(11 月) | **A/B 测试 + Golden case** | 线上流量分流 · 回测 · Golden case CRUD · 自动从 production bad case 生成 golden |

### 🟩 Engineer B · Quality UX 路线

| 月 | 主线 | 关键交付 |
|---|---|---|
| **M1**(6 月) | **首发素材 + UX 打磨** | Hero gif/mp4(45 秒)· README 截图升级 · 移动端响应式扫一遍 · Loading/Empty/Error 状态统一 |
| **M2**(7 月) | **Cluster 详情 + 历史** | Cluster 独立详情页 · Prompt 版本时间线 · Event 搜索 / filter · 跨产品对比图 |
| **M3**(8 月) | **Replay UX v2** | 双 pane 同步滚动 · score delta 柱状图 · "Save as Golden Case" 一键 · auto-generated changelog |
| **M4**(9 月) | **跨产品分析 + 团队** | Org-level 仪表盘 · 多产品热力图 · Team members 管理 UI · 邀请流程 |
| **M5**(10 月) | **Cloud Marketing** | Pricing 页 · Signup 流程 · "Trusted by" logo 墙 · 案例研究模板 · Cloud onboarding |
| **M6**(11 月) | **i18n + a11y + 移动** | 英 / 中切换完整 · WCAG AA · 移动端 dashboard 可用 · 性能审计 |

### 🟪 你的 6 个月

| 月 | 主线 | 关键交付 |
|---|---|---|
| **M1** | 启动周准备 | HN 文案 · Product Hunt 主页 · 知乎专栏 · 跨境 KOL 名单 · 录第一支 5 分钟 demo 视频 |
| **M2** | 公开 launch | 同周齐发 HN / PH / Reddit / 知乎 / 掘金 · 24 小时回所有 HN 评论 · 早期用户访谈 |
| **M3** | 用户案例 + 社区 | CRM Claw + HelpKnow 案例研究博客 · Discord 服务器 · 第一个外部 contributor 跟进 |
| **M4** | 集成营销 | LangChain integration 博客 · Twitter Space · 跨境 AI 圈 KOL 合作 |
| **M5** | Cloud beta + Enterprise outreach | Cloud waitlist 邀请 · 50 家潜在 enterprise LinkedIn 一对一 · 公司注册(可选) |
| **M6** | 公开演讲 + 决策 | 投稿 PyCon / KubeCon · Hacker News AMA · 决定是否离职 · 招第 2 个工程师? |

---

## 3. 协作机制

### 3.1 沟通节奏

| 频率 | 形式 | 时长 | 内容 |
|---|---|---|---|
| 每天 | 异步钉钉 / Slack | 5 分钟 | 我在哪个模块改什么 + 阻塞 |
| **每周二中午** | 视频同步 | 45 分钟 | **每人 demo 自己模块的进度**(关键)· 优先级 · 共享代码冲突 |
| 每周一晚 | 异步周报 | 15 分钟 | 上周完成 + 本周计划(你 / A / B 各发一条)|
| 每两周五 | RFC review | 60 分钟 | 跨模块 / 大架构 / Schema 大改动 |
| 每月最后一周五 | 月度回顾 | 90 分钟 | 看数据 + 调整下月 plan + 团队情绪 |

**模块化下尤其重要**:**每周一次 demo**——否则两人会朝不同方向跑。

**绝对禁止**:每天开早会 / 进度 ping。**两人各自模块,各自走,各自爽。**

### 3.2 决策矩阵

| 决策 | 谁拍板 | 谁咨询 |
|---|---|---|
| 做不做某 feature | **你** | 对应 module owner 评估工作量 |
| **本模块**的实现细节(schema / 算法 / 组件)| **module owner** | 无需咨询 |
| 本模块的依赖引入 | **module owner** | PR 里说明 trade-off,无需开会 |
| 跨模块的 API 契约 | **provider 一方拟,consumer sign-off** | 你 review 业务 intent |
| **共享代码**(schema.ts / 设计系统 / lib)修改 | **改的人主导**,**另一人必 review** | — |
| 重大架构改动(改部署 / 改语言 / 引入大型依赖)| **3 人共议** | 写 RFC,3 人投票 |
| 紧急 hotfix | **任何人**(先修后说)| 事后 retro |
| 发布对外内容(博客 / Tweet / 公告)| **你** | 工程师只校对技术准确性 |

### 3.3 共享代码与边界冲突

**绝对会被两个模块都碰的文件**(必须协调):

| 文件 | 处理方式 |
|---|---|
| `apps/api/src/db/schema.ts` | 加 column / 表前**在群里 @ 一下**;**改老 column** 要走 RFC |
| `apps/web/components/`(设计系统) | **Engineer B 主导**,A 提需求由 B 实现;PR 互 review |
| `apps/api/src/lib/`(共用工具) | 任何人改;**对方必 review** |
| `apps/web/lib/api.ts`(前端 API client) | **Engineer B 拥有**,A 加端点时通知 B 加客户端方法 |
| `package.json`(deps)| 加前 ping 群;锁版本(`bun.lock` 跟着 commit) |
| `nginx.conf` / `systemd/` / `docker-compose.yml` | **Engineer A 主导**(infra 偏检测侧)|
| `docs/` | 各自模块的文档自己写,共用文档(README/CONTRIBUTING)任一人改 |

**边界扯不清的处理**:

如果出现"这是 A 的还是 B 的?"3 次以上 →**重画边界,不要凑合**。常见场景:
- "Replay UI 显示 Judge 评分,Judge 改了字段" → 字段归 A(Judge owner),B 跟着改 UI
- "Dashboard 显示 Cluster 名,Cluster worker 自动生成 name" → name 由 A 生成,B 只展示

**统一原则**:**数据由 producer 决定结构,consumer 适应**。

### 3.4 PR / Review 规则

| PR 类型 | Primary reviewer | 备注 |
|---|---|---|
| **A 模块内** | **B**(轻 review) | 业务理解 + 横向认知 |
| **B 模块内** | **A**(轻 review) | 同上 |
| **共享代码**(schema / lib / 设计系统) | **两人都必须 review** | block 前需 sign-off |
| **跨模块 contract 改动** | **两人都必须 review** + 你 sign-off intent | 写 issue 先讨论 |
| 文档 / 配置 | 任一人 | 拼写 / 错别字可自 merge |

**Review SLA**(同前):
- 普通 PR · 48 小时
- 大 PR(>200 行)· 72 小时
- 紧急 fix · 4 小时

**Review 礼仪**:
- ✅ 24 小时内**至少回应一次**(哪怕"看过了,周末仔细看")
- ✅ 提建议用问句:"这里用 X 而不是 Y 的原因是?"
- ✅ 可以 approve with comments — 不为小事 block
- ❌ 不要 nitpick(空格、引号风格)— 交给 lint
- ❌ 不要把"我会这么写"当成 block 理由

### 3.5 工作纪律

- **Conventional Commits**:`feat:` / `fix:` / `docs:` / `chore:` / `refactor:` / `perf:`
- **Commit scope 用模块名**:`feat(judge): ...`、`feat(replay-ui): ...`、`fix(auth): ...`
- **每周提交节奏**:至少 3 个 commit(健康指标)
- **绝不**:
  - 直接 push main
  - 提交 `.env` / secret
  - 把 admin token 写死在代码
  - skip CI / `--no-verify`
- **必做**:
  - 改 schema 一定 generate + commit migration
  - 加新 env 一定更新 `.env.example` + DEVELOPMENT.md
  - 加新端点 / 改 API contract 一定更新 docs/API.md

---

## 4. 风险 + 应对(模块化特有)

| 风险 | 应对 |
|---|---|
| **各模块 UI 风格不一致** | B 维护设计系统,A 严格用现成组件;每月 UI consistency review |
| **都改 schema.ts 撞车** | 群里先 ping;同周不同时改;改完立即 push 通知 |
| **一个模块的代码质量低** | review 不仅看自己模块,**互相 review 30% 的 PR** 保持横向认知 |
| **模块边界扯不清** | 出现 3 次以上 → 重画边界,不要凑合 |
| **一人请假 / 离职 / hire 慢** | 关键模块代码 + 文档要透明;**每月 1 小时 buddy walkthrough**:互相讲一遍自己模块 |
| **A 写 UI 难看 / B 写 worker 简陋** | 不强求一人通吃所有事;**复杂的可以求助**(对方 pair 1 小时不收 PR 名次)|
| **共享代码改动谁也不想做** | 月度 retro 看共享代码 PR 数 / owner;**不能让 schema.ts 变成 nobody's land** |

---

## 5. 启动这套工作流(第 1 周做)

### Day 1
- [ ] 你:把本文档 + WORKFLOW.md 发给 A / B,让他们读 + 提反馈
- [ ] 三人开 90 分钟 kick-off 视频会(就这一次)
- [ ] 决定:钉钉 / Slack 哪个用作日常异步
- [ ] **明确**:A / B 各自认领的模块 list(本文档 §1.2 / §1.3 那两张表)

### Day 2-3
- [ ] 你:列下 M1 优先级 issue(20 个,标 `module:engine` / `module:ux` 标签)
- [ ] Engineer A:扫一遍 4 个 worker + SDK 代码,提 1 个 "I noticed..." issue
- [ ] Engineer B:扫一遍 dashboard + auth + replay UI,提 1 个 "应该改" issue

### Day 4-5
- [ ] Engineer A 拿 1 个 good-first-task(比如 API rate limit / 加 Slack webhook)
- [ ] Engineer B 拿 1 个(比如 cluster 详情页 / 移动端响应式)
- [ ] 你:写 SmartLoop 的 launch HN 文案 v1

### Week 2 起
- 进入正常节奏:每周一晚周报 / 每周二中午 demo / 每两周五 RFC

---

## 6. 团队配置长期演化

### 现在(3 人)
- 你 + A + B —— **执行优先于扩张**

### 6 个月后(可能 4-5 人)
- 加 DevRel / 社区运营(如果 stars 上千 + Discord 活跃)
- 或加**第 3 个全栈工程师**接 Phase 3 模块(Intelligence — auto-fix 建议、回归预测、跨产品洞察)

### 1 年后(可能 5-8 人)
- 加销售 / BD(如果 Cloud + Enterprise 启动)
- 第 4 / 5 个工程师接新模块

**不要过早扩张**。3 个能 full-stack 的人产出的事比 8 人分前后端多得多。

---

## 7. 长期保鲜法

OSS 项目最大杀手不是"做不出来",是"做无聊了"。3 个保鲜技巧:

1. **每月一个让自己兴奋的功能**——不一定有商业价值,但能让你周末想打开 IDE。比如:Voice replay / AI-generated test cases / Agent benchmark
2. **每月公开 metric**——stars / contributors / weekly active deployments。**透明度是动力**
3. **每季度团队 offsite**——半天 zoom 也行。聊一些"我们为什么开始做 SmartLoop"的初心。**情绪资本和代码资本一样重要**

---

## 8. 给团队的一句话欢迎

> 我们不是在做一个内部工具。
> 我们在做**任何 AI 团队 5 年后都默认装的东西**——像今天的 Sentry。
> 这件事可大可小,**取决于我们 3 个人能不能扛 6 个月、12 个月、24 个月**。
> 每个人有自己的模块、自己的节奏、自己的产品 ownership。
> 节奏比速度重要。Issue 比 epic 重要。Demo 比 PRD 重要。
> 欢迎一起。

---

## 附录:模块化常见误区

| 误区 | 真相 |
|---|---|
| "模块化 = 不分前后端 = 不用看对方代码" | 错。30% 的 review 还是要跨模块,保持横向认知。 |
| "我的模块就是我的世界" | 错。共享代码(schema / 设计系统 / lib)是公地,所有人维护。 |
| "Engineer A 不会写 React 就让 B 帮 A 写所有 UI" | 错。这退化成前后端分工了。**Pair 1 小时讨论可以,代我做不行**。 |
| "API 契约不用商量,我改完通知 B 改就行" | 错。改 contract 走 §3.3 的"3 步":issue 讨论 → 兼容 PR → 切换 PR。 |
| "每个模块独立部署" | 错。还是一个仓库 + 一个 staging。模块化在**代码所有权层面**,不在部署层面。 |

---

## 附录:文档链接合集

- **本文档**:`docs/TEAM.md`(角色 + 模块 + 6 个月路线)
- **协作工作流**:`docs/WORKFLOW.md`(每天怎么码)
- **产品路线图**:`docs/ROADMAP.md`(已完成 / 待办)
- **开源运营路线图**:`docs/OPEN_SOURCE_ROADMAP.md`(社区 / launch)
- **团队分享 pitch**:`docs/SHARE.md`(给团队介绍)
- **路演幻灯片**:`docs/SLIDES.md`(对外演讲)
- **架构 / 开发 / 部署 / API / SDK / Secrets**:`docs/` 目录全部

任何对本文档的修改/反对/补充——**发 PR 改它**。这文档本身也是开源,**也欢迎贡献**。
