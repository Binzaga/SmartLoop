# 模块化协作工作流

> 一个仓库,两个 full-stack 工程师,各自拥有一组模块端到端。
> 配套 `docs/TEAM.md`(模块分工)和 `CONTRIBUTING.md`(贡献规范)阅读。

**面向**:Engineer A(Quality Engine)+ Engineer B(Quality UX)
**目标**:5 分钟看完 = 知道每天怎么干、模块边界怎么处理、共享代码怎么协作

---

## TL;DR

| 场景 | 做法 |
|---|---|
| 改本模块内代码 | 自己拉 branch、自己实现 API + UI、自测、merge,对方轻 review |
| 改共享代码(schema/lib/设计系统)| 在群里 @ 一下 → 拉 branch → **对方必须 review** → merge |
| 改跨模块 contract(我的字段 B 在用)| **3 步走**:开 issue 讨论 → 兼容 PR(双字段)→ consumer 切换 → 清理 PR |
| 两人同时改同一文件(比如 schema.ts)| **谁后 push 谁 rebase**(永远不 force-push 共享 branch)|
| 改 schema.ts | 一定 `bun run db:generate` + commit migration + 通知对方 |

**核心**:**代码一个仓库,所有权按模块分**。
不是 BE / FE,是 **Quality Engine(A)/ Quality UX(B)**。

---

## 1. 仓库就是这么排列的

```
smartloop/
├── apps/
│   ├── api/                                ← 既是 A 又是 B(各自端到端)
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   │   ├── events.ts               ← A(SDK ingest)
│   │   │   │   ├── auth.ts                 ← B(auth + session)
│   │   │   │   ├── replay.ts               ← B(Replay)
│   │   │   │   ├── dashboard.ts            ← B(dashboard 聚合)
│   │   │   │   ├── admin.ts                ← 共享(各加各的)
│   │   │   │   └── judge.ts                ← A(judge 触发)
│   │   │   ├── services/
│   │   │   │   └── judge.ts                ← A
│   │   │   ├── workers/
│   │   │   │   ├── judge-worker.ts         ← A
│   │   │   │   ├── cluster-worker.ts       ← A
│   │   │   │   ├── alert-worker.ts         ← A
│   │   │   │   └── replay-worker.ts        ← B(Replay 一部分)
│   │   │   ├── db/schema.ts                ← ⚠️ 共享(both)
│   │   │   └── lib/                        ← ⚠️ 共享
│   │   └── .env                            ← 不进 git
│   └── web/                                ← B 主导,A 偶尔加配置 UI
│       ├── app/
│       │   ├── page.tsx                    ← B(marketing)
│       │   ├── login/                      ← B(auth)
│       │   ├── dashboard/                  ← B(全部)
│       │   └── ...
│       ├── components/                     ← ⚠️ B 维护,A 复用
│       ├── lib/api.ts                      ← B 拥有,A 加端点要通知
│       └── .env.local                      ← 不进 git
├── packages/
│   └── sdk-node/                           ← A(SDK 全部)
├── deploy/                                 ← A 主导(infra)
├── docs/                                   ← 各自模块的文档自己写
└── scripts/                                ← 任何人
```

**关键**:**90% 的改动只动一个文件夹/文件**。
**10% 的改动是共享代码**——这正是协作机制的重点。

---

## 2. 每天怎么开始

### 早上(5 分钟):

```bash
cd ~/smartloop
git checkout main
git pull --rebase

# 看看对方 push 了什么
git log --oneline main@{1.day.ago}..main
```

### 拉新 branch:

```bash
git checkout -b feat/<scope>-<name>
```

**Branch / commit scope 用模块名**:
- `feat/judge-multi-model` (A)
- `feat/cluster-embedding` (A)
- `feat/alert-slack` (A)
- `feat/replay-sync-scroll` (B)
- `feat/dashboard-search` (B)
- `feat/auth-team-invite` (B)
- `feat/marketing-pricing-page` (B)
- `chore/schema-add-tags-index` (共享)

### 写代码 → 跑本地 → commit:

```bash
# 编辑你模块内的文件
git add -p
git commit -m "feat(judge): add temperature config"
```

**commit 信息也用模块 scope**——让 git log 一眼看出是谁动了什么。

### 一天结束(哪怕 WIP):

```bash
git push -u origin feat/judge-multi-model

# 立即开 Draft PR
# 标题:"WIP: judge 支持多模型路由"
# 描述:贴 1 张截图 / 1 段日志
```

---

## 3. 4 种协作场景

### 场景 A:本模块内改动(85% 的工作)

**例**(A):改 Judge prompt 让评分更准
**例**(B):给 Replay 加 "Save as Golden Case" 按钮

**流程**:
1. Owner 拉 branch
2. 端到端实现(API + worker + UI 全在 owner 自己改)
3. 本地测
4. PR → 对方 **轻 review**(理解 intent + 找明显问题,不 nitpick)
5. Merge

**对方做什么**:看过 PR、给 emoji approve、提 1-2 个建议。**绝不阻塞**。

### 场景 B:共享代码改动(10% 的工作)

**例**:加新表 / 改设计系统组件 / 升级公共依赖

**流程**:
1. 群里 @ 一下:"我准备加 `notifications` 表"
2. **等对方 ack**(避免同时改 schema.ts 撞车)
3. 拉 branch
4. 改 schema → generate migration → 同 commit
5. PR → **对方必须 review**(不再是轻 review,要看清楚)
6. Sign-off 后 merge

**对方做什么**:仔细看共享代码的改动是否破坏自己的模块。**这个 review 不能 skip**。

### 场景 C:跨模块 contract 改动(4% 的工作)

**这是最敏感的场景**。比如 A 改了 `events.scores` 的 JSON 结构,B 的 dashboard 在用。

**3 步流程**:

```
Step 1: 提案
  A 开 issue:"准备把 scores.overall 从 int 改成 { value, confidence }"
  B 评论 sign-off + 列出哪几个组件要跟改

Step 2: 兼容 PR
  A 改 worker 同时返回新老两个字段
  A 改完 merge
  B 现在可以选择用新字段

Step 3: 切换 + 清理
  B 改 UI 用新字段
  B merge
  A 发清理 PR 删老字段
  A merge
```

**绝不**:A 一次性改完 schema/worker 让 B 跟。**这会破坏 staging**。

### 场景 D:小型跨模块协作(1%)

**例**:B 想给 Replay 详情页加一个"AI 写一段总结"按钮,需要新端点

**两种打法**:

#### D.1 B 自己写(推荐 — 小)
B 自己加端点 + UI。**自己 review 自己**(A 给 emoji approve 就行)。
B 全栈,30 行 API 代码自己搞定不必等 A。

#### D.2 接力(推荐 — 大)
B 开 issue:"需要 `POST /admin/replay/:id/summarize`,返回 markdown"
A 实现(因为涉及 Judge 调用)
B 等 A merge,然后接前端
**适合涉及 Judge / Cluster / Alert 等 A 拥有的核心组件的场景**

---

## 4. 本地开发各自起的栈

两个工程师**完全独立的本地环境**——他们 push 才能让对方看到。

### Engineer A 本地:

```bash
# 数据库
docker compose up -d

# 起 API + 4 个 worker
cd apps/api && bun run dev

# Curl 自测
curl -X POST http://localhost:8088/v1/events ...
```

**前端可不开**——除非要测端到端 UX。

### Engineer B 本地:

**选项 A:本地前端 + staging API**(推荐日常):

```dotenv
# apps/web/.env.local
SMARTLOOP_API_URL=http://47.82.1.197
SMARTLOOP_ADMIN_TOKEN=<staging admin token>
```

```bash
cd apps/web && bun run dev
```

→ **不污染 staging 数据,能看到真数据**。

**选项 B:全本地栈**(测联调):

```bash
docker compose up -d
cd apps/api && bun run dev   # 终端 1
cd apps/web && bun run dev   # 终端 2
```

```dotenv
SMARTLOOP_API_URL=http://localhost:8088
```

→ **全部本地**。改 schema 要本地迁移。

### 你的本地(PM):

通常不起任何服务。看效果就开浏览器到 staging。

---

## 5. PR / Review 规则

### Review 矩阵(模块化版)

| PR 类型 | Primary reviewer | 是否 blocking |
|---|---|---|
| **A 模块内** | **B**(轻 review) | 24h 内 emoji approve · 不 block |
| **B 模块内** | **A**(轻 review) | 同上 |
| **共享代码**(schema / lib / 设计系统) | **对方** | **Block until reviewed**(48-72h)|
| **跨模块 contract 改动** | **另一方** + 你 sign-off | **Block until both approve**(72h) |
| 文档 / 配置 | 任一人 | 不 block |

### Review 礼仪

- ✅ 24 小时内**至少回应一次**(哪怕"看过了,周末仔细看")
- ✅ 提建议用问句:"这里用 X 而不是 Y 的原因是?"
- ✅ 可以"approve with comments"——不为小事 block
- ❌ 不要 nitpick(空格、引号风格)——交给 lint
- ❌ 不要在 review 里展开大范围设计讨论(那应该在 issue 里)
- ❌ 不要把"我会这么写"当成 block 理由

### Merge 规则

- 1 个 approval + 绿色 CI → **作者自己 squash merge**
- 共享代码 / contract 改动 → **两个 approval 才能 merge**
- Branch 删除(GitHub 设置自动开)

---

## 6. 怎么避免冲突

### 90% 的冲突是因为:

| 原因 | 怎么避 |
|---|---|
| 两人同时改 `schema.ts` | **加 column 前 ping 群**(最常见冲突) |
| 两人同时升级 `package.json` 依赖 | 同上 |
| 两人同时改 `globals.css` / 设计 token | B 主导,A 提 issue 而不是直接改 |
| 老 branch 不 rebase | 每天早上 `git pull --rebase origin main` |
| Force-push 共享 branch | **绝不**(单人 branch 例外) |

### 出冲突了:

```bash
git fetch origin
git rebase origin/main
# 解冲突...
git add <files>
git rebase --continue
git push -f origin <your-branch>   # 仅限你自己的 branch
```

---

## 7. Schema 变更特别小心

`apps/api/src/db/schema.ts` 是**两人都会改的源头**。

**改 schema 的强制流程**:

```bash
# 0. 群里 @ 一下:"我准备改 schema 加 cluster_assignment 表"
# 1. 改 schema.ts
# 2. 生成 migration
cd apps/api
bun run db:generate
# 3. 看一眼新生成的 src/db/migrations/XXXX_*.sql
# 4. 本地应用
bun run db:migrate
# 5. 改用到 schema 的代码(自己模块的)
# 6. commit schema + migration + 代码 一起
git commit -m "feat(db): add cluster_assignment table"
# 7. push + PR + ping 对方 review
```

**绝不**:
- 修改老 migration(已 applied,改了无效)
- 改 schema 不生成 migration
- 删 migration 文件

---

## 8. 部署 / Staging

**Staging**:http://47.82.1.197(就这一个,大家共用)

**目前手动部署**:

```bash
ssh root@47.82.1.197
cd /home/jump/smartloop
git pull
bun install              # 万一新增了依赖
cd apps/api && bun run db:migrate   # 万一改了 schema
systemctl restart smartloop-api smartloop-web
```

**未来(M2 后)**:GitHub Actions on push to main 自动部署。

**Hot fix**:任何工程师都可以 SSH 上来执行。`journalctl -u smartloop-api -n 100` 看日志。

**Systemd 单元已就位**:`/etc/systemd/system/smartloop-{api,web}.service` ── 自动重启、boot 自启。

---

## 9. FAQ

### Q1:我是 Engineer A,但 Replay 改了 API 影响了我的 Judge 怎么办?

走"跨模块 contract"的 3 步流程(场景 C)。B 先开 issue,你 sign-off,然后 B 自己实现兼容 PR。

### Q2:我对自己模块要重大重构,需要谁同意?

只要不破坏共享代码 / 跨模块 contract,**不需要任何人同意**。
但建议在每周二同步会先 demo 一下"我准备这么重构",让对方有个心理准备。

### Q3:我加了一个 UI 组件,觉得放到 `components/` 给全家用更好?

跟 B 商量(因为 B 是设计系统 owner)。如果 B 同意,你 PR 加进设计系统,A 也可以用。

### Q4:为什么 schema.ts 不按模块分文件?

技术原因:Drizzle 的 migration 需要单一 schema 入口。
我们用 **commit scope 区分** owner(`db(judge):`、`db(replay):`)+ ping 协调。

### Q5:CI 红了怎么办?

- Lint / type 错 → 自己改
- Test 失败 → 看日志
- 不确定 → PR 标 `[help]` + @ 对方

### Q6:.env 文件怎么传?

不通过 git。新成员加入找队友要(钉钉私聊 / 1Password)。

### Q7:别人模块的 bug 我发现了,该不该自己修?

**直接发 PR + tag 对方 review**。
好的工程师文化是直接动手——除非 bug 涉及他正在改的代码,那就先问。

### Q8:模块边界在哪里不清楚怎么办?

**问对方 + 在 issue 里讨论**。
出现 3 次以上 → 写进 `docs/TEAM.md` 重新明确边界。

---

## 10. 一条总规则

> **代码一个仓库,所有权按模块分。**
>
> **每人对自己的模块端到端负责(API + DB + Worker + UI)。**
>
> **共享代码 = 公地,改之前先吆喝一声。**
>
> **沟通最少,信任最大。**

---

## 附:典型一周节奏

| Day | A(Quality Engine) | B(Quality UX) | 你 |
|---|---|---|---|
| 周一 | rebase main · 起新 branch · 早 push WIP | 同 | 周报 · 写 issue · 回 community |
| 周二 | 写代码 · 中午同步会(45min,demo)· review B 的 PR | 同 | 同步会 + 中午写 1 段内容 |
| 周三 | merge PR · 拉下个 module task | 同 | review intent 不 review 实现 |
| 周四 | 写代码 / review | 同 | 写一篇博客 |
| 周五 | merge final PR · staging 验证 | 同 | 双周 RFC review · staging tour |
| 周末 | **不工作**(除紧急) | 同 | 可选 |

---

## 附:沟通频次模板

**必要时**(用 @ / call):
- "我要改 schema 加 X 表,你避一下"
- "我要改 events.scores 的字段语义,需要你 sign-off"
- "staging 挂了"
- "我请假今天 / 这周末"

**贴在群里**(可以发不强求回复):
- "我开了 PR #42,有空看看"
- "我 merge 了 schema 改动,你 rebase 一下"
- "周末我可能折腾一下 X,这个不在 M1 路线里"

**绝对不要**:
- 每天问"今天什么进度"
- 每天问"那个 issue 我是不是该做"
- 给对方模块的 PR 提风格 nitpick

---

**这份文档欢迎反馈 / PR 改**。它不是法律,是大家用得舒服的协作惯例。
