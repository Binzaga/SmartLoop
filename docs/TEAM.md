# 团队分工与技术路线

> 3 人小团队怎么把 SmartLoop 做大,且不互相踩脚

**面向**:SmartLoop 团队成员(你、后端、前端)
**目标**:每个人清楚自己未来 6 个月负责什么、什么时候做什么、和谁怎么协作
**最后更新**:2026-05-19

---

## TL;DR

| 角色 | 域 | 不做什么 |
|---|---|---|
| **你**(PM / 方向) | 产品 / 战略 / GTM / 社区 / 路线图 / 对外发声 | 不写业务代码,只在必要时 RFC 评审 |
| **后端工程师** | API / DB / Workers / SDK / 基础设施 | 不做前端样式;不一个人定 product 方向 |
| **前端工程师** | Dashboard / 营销站 / SDK 集成示例 / 设计系统 | 不做后端业务逻辑;不擅自改 API 契约 |

**核心原则**:**Clear ownership beats clear coordination**。
能让一个人决定的事,绝不开 3 人会议。

---

## 1. 角色边界与职责

### 1.1 你 — Product / Strategy Lead

**你拥有的决定权**:
- 产品愿景 + 路线图优先级
- "做不做某功能" 的最终拍板
- 对外品牌 / 内容 / 演讲 / 路演
- 社区互动(Issue / Discussion 第一回应,然后转给对应工程师)
- 业务方关系(CRM Claw / HelpKnow 团队)
- 商业化策略(Cloud 时机、定价、Enterprise 节奏)

**你**不**该做的事**:
- ❌ 写业务代码(除非紧急 hotfix)
- ❌ 干涉前端组件实现细节 / 后端 schema 设计
- ❌ 越级 review(让前端 review 后端代码会出问题)

**你的日常 30-60 分钟节奏**:
- 上午:回 Issue / Discord 评论(SLA 24 小时)
- 中午:写一段内容(Dev.to / 知乎 / Twitter)
- 下午:产品 review,看前端 / 后端的输出
- 每周一晚:写一封 「上周做了什么 + 下周做什么」给团队

### 1.2 后端工程师

**域**:
- Fastify API(`apps/api/src/routes/`, `services/`, `workers/`)
- Drizzle schema + migration(`apps/api/src/db/`)
- 4 个 worker(judge / cluster / alert / replay)
- 节点 SDK(`packages/sdk-node/`)+ 未来的 Python SDK
- 部署 / systemd / Docker / nginx
- CI/CD pipelines
- 性能 + 可观测性

**决定权**:
- 数据库 schema 设计 → 自己决定,**事后通知**前端
- API 契约新增 → 提前**和前端对齐**(RFC 或 issue)
- 后端架构选型 → 自己决定,有疑虑写 RFC

**KPI**(M1-M3):
- API p99 < 50ms
- Worker tick 不漏 + judge 无积压
- 0 个 commit 含 secret
- Python SDK 接入示例可跑通(M3)

### 1.3 前端工程师

**域**:
- Next.js 前端(`apps/web/`)— Dashboard + 营销站
- 组件 / 设计系统(`components/`)
- 视觉规范、动画、响应式
- 用户体验流程(登录 / 创建产品 / 看 cluster / 跑 replay)
- 性能(LCP / hydration)
- A11y / 国际化(i18n)

**决定权**:
- 组件设计 / 样式 / 动画 → 自己决定
- 页面布局 / 信息架构 → 自己决定,**演示给团队**确认 UX
- 引入新前端库 → 自己决定,但要在 PR 里说明 trade-off

**KPI**(M1-M3):
- Landing page LCP < 2s
- Dashboard 首屏 < 1s
- Mobile responsive 全部页面(M2)
- Hero gif + README polish(M1)

---

## 2. 6 个月技术路线(按角色拆)

### 🟦 后端工程师的 6 个月

| 月 | 主线 | 关键交付 |
|---|---|---|
| **M1**(6 月) | OSS 基建 + 稳定性 | `systemd` 化部署 · GitHub Actions CI/CD 启用 · Docker 镜像 push GHCR · API rate-limiting · 日志接入 `/var/log/smartloop/` |
| **M2**(7 月) | Python SDK | 接口 1:1 对齐 Node SDK · `pip install smartloop` · Colab notebook · LangChain `CallbackHandler` |
| **M3**(8 月) | 真聚类引擎 | Milvus 集成 · bge-m3 向量化 · DBSCAN · cluster name 自动生成(LLM)· 根因推断 |
| **M4**(9 月) | 多通道告警 + Webhook 框架 | Slack / Telegram / 飞书 / 自定义 webhook · 告警规则 DSL · 静默/抑制 |
| **M5**(10 月) | Cloud-ready hardening | 多租户隔离(per-org 严格)· 事件量按 plan 配额 · Stripe billing 钩子 · audit log 接口 |
| **M6**(11 月) | A/B 测试 + Golden case 引擎 | 线上流量分流 · 回测 · `/admin/golden-cases` CRUD · 自动从 production bad case 生成 golden |

### 🟩 前端工程师的 6 个月

| 月 | 主线 | 关键交付 |
|---|---|---|
| **M1**(6 月) | Polish + 首发素材 | Hero **gif / mp4**(45 秒,Dashboard 全流程演示)· README 截图升级 · 移动端响应式扫一遍 · Loading / Empty / Error 状态统一 |
| **M2**(7 月) | Cluster + 历史详情 | Cluster 详情页(独立路由)· Prompt 版本时间线 · Event 搜索 / filter · 跨产品对比图 |
| **M3**(8 月) | Replay UX v2 | 双 pane 同步滚动 · score delta 可视化柱状图 · 自动生成 changelog · "Save as Golden Case" 一键流程 |
| **M4**(9 月) | 跨产品分析 + 团队视图 | Org-level 仪表盘 · 多产品热力图(cluster × 产品)· 团队成员管理 UI |
| **M5**(10 月) | Cloud marketing pages | Pricing 页 · Signup 流程 · "Trusted by" logo 墙 · 案例研究模板 |
| **M6**(11 月) | i18n + Accessibility + 移动端 | 英 / 中切换完整 · WCAG AA 达标 · 移动端 dashboard 可用 · 性能审计 |

### 🟪 你的 6 个月

| 月 | 主线 | 关键交付 |
|---|---|---|
| **M1** | 启动周准备 | HN 文案 · Product Hunt 主页 · 知乎专栏 · 跨境 KOL 名单 · 录第一支 5 分钟 demo 视频 |
| **M2** | 公开 launch | 同周齐发 HN / PH / Reddit / 知乎 / 掘金 · 24 小时内回所有 HN 评论 · 早期用户访谈 |
| **M3** | 用户案例 + 社区运营 | CRM Claw 案例研究博客 · HelpKnow 案例 · Discord 服务器 · 第一个外部 contributor 跟进 |
| **M4** | 集成营销 | LangChain integration 博客 · Twitter Space · 跨境 AI 圈 KOL 合作 |
| **M5** | Cloud beta + Enterprise outreach | Cloud waitlist 邀请 · 50 家潜在 enterprise LinkedIn 一对一 · 公司注册(可选)|
| **M6** | 公开演讲 + 决策 | 投稿 PyCon / KubeCon · Hacker News AMA · 决定是否离职做 · 招第 2 个工程师? |

---

## 3. 协作机制

### 3.1 沟通节奏(刚刚好,不开多余的会)

| 频率 | 形式 | 时长 | 内容 |
|---|---|---|---|
| **每天** | 异步钉钉 / Slack | 5 分钟 | 我在做什么 + 有没有阻塞 |
| **每周一晚** | 异步周报 | 15 分钟 | 上周完成 + 本周计划(你 / 后端 / 前端 各发一条)|
| **每周二中午** | 视频同步 | 45 分钟 | demo / 难题讨论 / 优先级对齐 |
| **每两周五** | RFC review | 60 分钟 | 架构 / 大改动 / 商业化方向 |
| **每月最后一周五** | 月度回顾 | 90 分钟 | 看数据 + 调整下月 plan + 团队情绪 |

**绝对禁止**:每天开早会 / 每天对齐进度。**这是 1989 年的工厂模式,不是 2026 年的 OSS 团队。**

### 3.2 决策矩阵

> 一句话原则:**能让一个人决定的事,绝不开会。**

| 决策 | 谁拍板 | 谁咨询 |
|---|---|---|
| 做不做某 feature | **你** | 工程师评估工作量 |
| 后端架构 / schema | **后端** | 前端如果有影响,告知 |
| 前端 UX / 组件 | **前端** | 后端如果涉及 API,告知 |
| API 新增 / 改动 | 后端起草,**前端 sign-off** | 你只 review 业务 intent |
| 引入新依赖 | **该域工程师** | PR 里说明 trade-off,无需开会 |
| 发布对外内容(博客 / Tweet / 公告)| **你** | 工程师只校对技术准确性 |
| 紧急 hotfix | **任何人**(先修后说)| 事后 retro |
| 重大架构改动(改 DB / 改部署 / 改语言)| **3 人共议** | 写 RFC,3 人投票 |

### 3.3 PR 流程

```
人发起 PR
   ↓
GitHub Action 跑 CI(lint + type check + smoke API boot)
   ↓
1 个同域同事 review(后端 review 后端,前端 review 前端)
   ↓
你 review 业务 intent / scope 是否过度
   ↓
作者自己 squash merge
   ↓
main 上自动 deploy 到 demo 环境(M2 之后)
```

**review SLA**:
- Trivial fix(typo / 注释):立即 merge
- Bug fix:**24 小时内** review
- Feature(<200 行):**48 小时内**
- Feature(>200 行):**72 小时内**

如果超时未 review,作者可以 ping(钉钉 @)。**review 拖太久是协作 bug**。

### 3.4 工作纪律(必读)

- **Conventional Commits**:`feat:` / `fix:` / `docs:` / `chore:` / `refactor:` / `perf:`
- **每周提交节奏**:至少 3 个 commit(不是 KPI,是健康指标)
- **绝不**:
  - 直接 push main
  - 提交 `.env` 或 secret
  - 把 admin token 写死在代码
  - skip CI / `--no-verify`
- **必做**:
  - 改 schema 一定 generate + commit migration
  - 加新 env 一定更新 `.env.example` + DEVELOPMENT.md
  - 加新端点一定更新 docs/API.md

---

## 4. 已知风险 + 应对

| 风险 | 影响 | 应对 |
|---|---|---|
| 我们都白天有正职 | 时间紧 | 严格 20 小时 / 周边界,周末不做 OSS |
| 早期没流量,工程师士气低 | 离职风险 | 每周看 stars / Discord 增长曲线,**让 metric 透明化**给团队 |
| 你做的事看不到 | 后端 / 前端觉得"PM 不出工" | 你每周公开输出:1 篇内容 + 5 个 issue 回复 + 1 次访谈 |
| 后端和前端节奏不同步 | API 改了前端不知道 | 任何 API 改动**必须先写 issue + Frontend label**,前端在 sprint 里跟 |
| Code review 拖延 | 协作信任崩塌 | 24/48/72 小时 SLA,超时 ping 是允许的 |
| 紧急功能压倒长期规划 | "灭火"团队 | 每月最后一周保留**没有任何 deadline 的探索时间**,工程师自己挑要折腾的东西做 |

---

## 5. 启动这套工作流(第 1 周做)

### Day 1
- [ ] 你:把本文档发给后端 / 前端,让他们读 + 提反馈
- [ ] 三人开 90 分钟"kick-off"视频会(只这一次,合理)
- [ ] 决定:钉钉 / Slack 哪个用作日常异步

### Day 2-3
- [ ] 你:列下 M1 优先级 issue(20 个,标 `backend` / `frontend` / `docs` 标签)
- [ ] 后端:扫一遍仓库,熟悉 4 个 worker / API 路由结构,提 1 个 "I noticed..." issue
- [ ] 前端:扫一遍 dashboard,提 1 个"应该改的 UX" issue

### Day 4-5
- [ ] 后端拿 1 个 `good first task`(比如 systemd unit 文件 / API rate limit)
- [ ] 前端拿 1 个(比如 hero gif / cluster page 雏形)
- [ ] 你:写 SmartLoop 的 launch HN 文案 v1

### Week 2 onward
- 进入正常节奏:每周一晚 周报 / 每周二中午 同步 / 每两周五 RFC

---

## 6. 团队配置长期演化

### 现在(3 人)
- 你 + 后端 + 前端 — **执行优先于扩张**

### 6 个月后(可能 4-5 人)
- 加 **DevRel / 社区运营**(如果 stars 上千 + Discord 活跃)
- 或加 **算法 / ML 工程师**(如果 Phase 3 Intelligence 启动)

### 1 年后(可能 5-8 人)
- 加销售 / BD(如果 Cloud + Enterprise 启动)
- 加第 2 个后端 / 第 2 个前端

**不要过早扩张**。3 人能产出的事比 8 人多得多——前提是这 3 个人都清晰自己的域。

---

## 7. 长期保鲜法(给 6 个月后看)

OSS 项目最大的杀手不是"做不出来",是"做无聊了"。3 个保鲜技巧:

1. **每月一个让自己兴奋的功能**——不一定有商业价值,但能让你周末想打开 IDE。比如:Voice replay / AI-generated test cases / Agent benchmark leaderboard
2. **每月公开 metric**——stars / contributors / weekly active deployments。**透明度是动力**
3. **每季度团队 offsite**——半天 zoom 也行。聊一些"我们为什么开始做 SmartLoop"的初心。**情绪资本和代码资本一样重要**

---

## 8. 给团队的一句话欢迎

> 我们不是在做一个内部工具。
> 我们在做**任何 AI 团队 5 年后都默认装的东西**——像今天的 Sentry。
> 这件事可大可小,**取决于我们 3 个人能不能扛 6 个月、12 个月、24 个月**。
> 节奏比速度重要。Issue 比 epic 重要。Demo 比 PRD 重要。
> 欢迎一起。

---

## 附录:链接

- 工作流总线索:`docs/TEAM.md`(本文件)
- 产品路线图:`docs/ROADMAP.md`
- 开源运营路线图:`docs/OPEN_SOURCE_ROADMAP.md`
- 团队分享 pitch:`docs/SHARE.md`
- 路演幻灯片:`docs/SLIDES.md`
- 架构 / 开发 / 部署 / API / SDK / Secrets:`docs/` 目录全部

任何对本文档的修改/反对/补充——**发 PR 改它**。这文档本身也是开源,**也欢迎贡献**。
