# 前后端共同开发工作流

> 一个仓库,两个工程师,不互相踩脚的具体做法。
> 配套 `docs/TEAM.md`(分工)和 `CONTRIBUTING.md`(贡献规范)阅读。

**面向**:SmartLoop 后端 + 前端工程师
**目标**:5 分钟看完 = 知道每天怎么干、怎么跟另一个人配合、怎么不互相阻塞

---

## TL;DR

| 场景 | 做法 |
|---|---|
| 改前端样式 / 组件 | 自己拉 branch、自己测、自己 merge,后端不必知道 |
| 改后端 schema / worker | 自己拉 branch、生成 migration、自己 merge,前端不必知道 |
| 加新 API 端点 | 后端**先**写好 + 用 curl demo 给前端看 → 前端**再**接 |
| 改 API 契约(改字段 / 改路径) | 后端先开 issue,前端 sign-off → 后端改 → 前端跟着改 |
| 两个人同时改同一个文件 | **谁后 push 谁 rebase**(避免 force-push 共享 branch) |
| 改公共代码(`packages/` 或 schema) | 在群里 @ 一下,5 秒钟避免冲突 |

**核心**:**API 是接口,monorepo 不等于共有同一份代码**。`apps/api/` 是后端的,`apps/web/` 是前端的。

---

## 1. 仓库就是这么排列的

```
smartloop/
├── apps/
│   ├── api/                  ← 后端工程师的领地
│   │   ├── src/db/schema.ts  ← 改这里要生成 migration
│   │   ├── src/routes/       ← 加端点
│   │   ├── src/services/     ← 业务逻辑
│   │   ├── src/workers/      ← 4 个 worker
│   │   └── .env              ← 后端的环境变量(不进 git)
│   └── web/                  ← 前端工程师的领地
│       ├── app/              ← Next.js 页面
│       ├── components/       ← 组件
│       ├── lib/              ← 客户端工具
│       └── .env.local        ← 前端的环境变量(不进 git)
├── packages/
│   └── sdk-node/             ← 后端工程师的领地(SDK 给客户用)
├── docs/                     ← 任何人改
├── deploy/                   ← 后端工程师的领地(systemd 等)
├── scripts/                  ← 任何人改
└── README.md / CONTRIBUTING.md / 等等  ← 任何人改
```

**90% 的改动只动一个 `apps/*` 子目录**——这意味着**冲突极少**。

---

## 2. 每天怎么开始

### 早上(5 分钟):

```bash
cd ~/smartloop
git checkout main
git pull --rebase

# 看看其他人的 commit / Issue / PR
git log --oneline main..origin/main  # (空就是没新东西)
```

### 开始干活:

```bash
# 拉一个新 branch
git checkout -b feat/<scope>-<name>

# 例子:
# git checkout -b feat/web-cluster-detail-page
# git checkout -b feat/api-python-sdk
# git checkout -b fix/web-login-button-disabled
# git checkout -b docs/update-readme
```

**branch 命名规则**(强制):
- `feat/<scope>-<name>` 新功能
- `fix/<scope>-<name>` 修 bug
- `docs/<name>` 文档
- `chore/<name>` 配置 / 杂事
- `refactor/<scope>-<name>` 重构

`<scope>` 通常是 `web` / `api` / `sdk` / `infra`。

### 写代码 → 跑本地 → commit:

```bash
# 编辑文件...
git add -p   # 选择性 stage(养成习惯,别全部 -A)
git commit -m "feat(web): cluster detail page hero"
```

### 一天结束(哪怕没完):

```bash
# Push 到远端(就算 WIP 也 push)
git push -u origin feat/web-cluster-detail-page

# 立即在 GitHub 开 Draft PR
# 标题写 "WIP: 集群详情页",描述贴 1 张截图
# 这样另一个人能看到你正在做什么
```

**为什么 Draft PR 重要**:**对方能预见你的方向,提前避免冲突**。

---

## 3. 4 种协作模式 + 各自怎么走

### 模式 A:纯前端改(70% 的工作)

**例**:改一个组件的样式 / 加一个 dashboard 上的新 widget / 修登录按钮。

**流程**:
1. 前端拉 branch
2. 改 `apps/web/...`
3. 本地 `cd apps/web && bun run dev` 起前端
4. 浏览器自测
5. PR → 后端 / 你 review(因为是同一团队成员 review,不限于同域)
6. Merge

**后端**不需要知道这次改动,**也不要 review 实现细节**(review 业务 intent 可以)。

### 模式 B:纯后端改(20% 的工作)

**例**:改一个 worker 的 prompt / 加一个 admin 端点 / 修一个慢查询。

**流程**:
1. 后端拉 branch
2. 改 `apps/api/...`
3. 改了 `schema.ts`? → `bun run db:generate` + `bun run db:migrate`,**migration 文件一定要 commit**
4. 本地 `cd apps/api && bun run dev` 起 API
5. `curl` 自测 / 写一个 ad-hoc test
6. PR → 前端 / 你 review
7. Merge

**前端**通常不需要跟进,**除非接口对外行为变了**(就走模式 C)。

### 模式 C:加一个全新 feature(API + UI 都要)

**例**:加 cluster 详情页(需要新端点 + 新页面)。

**有两种打法**:

#### C.1 一个人独自做(推荐 — 简单 feature)

如果改动比较小,**让一个人(前端或后端)同时改两边**。

例子:前端要给 dashboard 加一个 "API 是否健康" 的小图标,需要后端加个 `/v1/health-detail`。
**让前端工程师自己加这两行 backend 代码就行**。
不要为了 30 行后端代码开个 ticket 等后端接力。

#### C.2 两个人接力(推荐 — 复杂 feature)

如果是 cluster 详情 / replay sandbox 这种**复杂**功能:

```
Day 1:
  - 你(PM)在 GitHub 开 issue,描述用户需求 + 大概的 UX 草图
  - 后端 + 前端在 issue 下评论,讨论 API 契约
  - 后端 commit 一份 API 契约草案(可以是 issue 里的 markdown,也可以是 PR 里一份新的 `docs/api/<feature>.md`)
  - 前端 sign-off

Day 2-3:
  - 后端拉 branch `feat/api-cluster-detail-endpoint`
  - 后端写完端点 + curl 截图贴在 PR
  - 同时,前端可以**用 mock 数据**先开始做页面(branch `feat/web-cluster-detail-page`)
  - 后端 PR merge

Day 4-5:
  - 前端把 mock 数据换成真接口
  - 前端 PR merge
  - 你在 staging 验收
```

**关键**:**API 契约写下来,先 sign-off,再实现**。不要口头约定 → 5 天后发现字段名不一样。

### 模式 D:改 API 契约(改字段 / 改路径 / 改语义)

**这是最危险的模式**。处理不好会让前端突然爆炸。

**流程**:
1. 后端**先**开 issue:"准备把 `/admin/products` 返回里的 `ownerTeam` 改成 `owner_team`"
2. 前端在 issue 评论 sign-off + 说明哪几个组件要跟着改
3. 后端先发**兼容 PR**(同时返回新老字段)
4. Merge 兼容 PR
5. 前端发 PR 切到新字段
6. Merge 前端 PR
7. 后端发**清理 PR**(删老字段)
8. Merge 清理 PR

**不要直接破坏性改动**——除非两个人**同一个分支**一起改一起 merge(罕见)。

---

## 4. 本地开发各自起的栈

两个工程师**完全独立的本地环境**——他们 push 才能让对方看到。

### 后端工程师本地:

```bash
# 数据库
docker compose up -d

# 起 API(hot reload)
cd apps/api && bun run dev

# 用 curl / Postman / Bruno 自测
curl -H 'X-Admin-Token: $ADMIN' http://localhost:8088/admin/products
```

**不需要起 web**——除非要测整体集成。

### 前端工程师本地:

```bash
# 起 Next.js dev
cd apps/web && bun run dev   # http://localhost:3001
```

**前端的 `.env.local`** 有两种选择:

**选项 A:用 staging 后端**(简单,推荐日常):

```dotenv
# apps/web/.env.local
SMARTLOOP_API_URL=http://47.82.1.197
SMARTLOOP_ADMIN_TOKEN=<你的 admin token>
```

→ 本地前端,远端 API + DB。**不会污染 staging 数据**,但能看到真数据。

**选项 B:跑完整本地栈**(测后端联调用):

```bash
docker compose up -d
cd apps/api && bun run dev   # 起 API
cd apps/web && bun run dev   # 另一个终端起 web
```

```dotenv
SMARTLOOP_API_URL=http://localhost:8088
```

→ 全部本地。**改 schema 要本地迁移**。

### 你的本地(PM):

通常不起任何服务。要看效果就开浏览器:
- 本地前端工程师推的进度:让他们发截图 / Loom 视频
- staging:http://47.82.1.197

---

## 5. PR / Review 规则

### Review 角色:

| PR 类型 | Primary reviewer | Optional reviewer |
|---|---|---|
| 纯前端(`apps/web/`)| 后端 (轻 review)| 你(业务 intent)|
| 纯后端(`apps/api/`)| 前端 (轻 review)| 你(业务 intent)|
| 跨层 | **两人都 review** | 你 |
| schema 变更 | **后端两人都 review**(就一个后端的话,你 backup)| — |
| 文档 / 配置 | **任一人** review | — |

### Review 礼仪:

- ✅ 24 小时内回复(哪怕"看过了,周末仔细看")
- ✅ 提建议用问句:"这里用 X 而不是 Y 的原因是?"
- ✅ 可以"approve with comments"——不要为了小事 block
- ❌ 不要在 review 里大范围讨论设计(那应该在 issue 里)
- ❌ 不要 nitpick(挑空格、引号风格)——交给 lint

### Merge 规则:

- 1 个 approval + 绿色 CI → 作者自己 merge
- **Squash merge** 永远是默认(commit history 整洁)
- Branch 删除(GitHub 设置自动开)

---

## 6. 怎么避免冲突

### 90% 的冲突是因为:

| 原因 | 怎么避 |
|---|---|
| 两人同时改 `package.json` 加依赖 | 开 PR 前 ping 群:"我要加 zod" |
| 两人同时改 `schema.ts` | 同上 |
| 两人同时改 `globals.css` | 同上 |
| 老 branch 长时间不 merge | 每天 `git pull --rebase origin main` |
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

`apps/api/src/db/schema.ts` 是**两个工程师都会 import 的源头**(后端用作 DB schema,前端类型 fork 自这里)。

**改 schema 的强制流程**:

```bash
# 1. 改 schema.ts
# 2. 生成 migration
cd apps/api
bun run db:generate
# 3. 看一眼新生成的 src/db/migrations/XXXX_*.sql
# 4. 本地应用
bun run db:migrate
# 5. 改用到这个 schema 的代码
# 6. commit schema + migration + 代码 一起
git commit -m "feat(db): add cluster_assignment table"
```

**绝不**:
- 修改老 migration 文件(已 applied,改了无效且让别人混乱)
- 改 schema 不生成 migration
- 删 migration 文件(让远端 DB 状态不一致)

---

## 8. 部署 / Staging

**Staging**:http://47.82.1.197(就是这一个,大家共用)

**目前**:Merge to main 后**手动**部署:

```bash
ssh root@47.82.1.197
cd /home/jump/smartloop
git pull
# 改了 deps?
bun install
# 改了 schema?
cd apps/api && bun run db:migrate
# 重启
systemctl restart smartloop-api smartloop-web
```

**未来**(M2 后):GitHub Actions 自动部署 on push to main。

**hot fix**:任何工程师都可以 SSH 上来执行。出问题用 `journalctl -u smartloop-api -n 100` 看日志。

---

## 9. FAQ

### Q1:我每天起几个终端?

后端 3 个:
1. `cd apps/api && bun run dev` — API hot reload
2. `docker compose logs -f postgres` — DB 日志(可选)
3. 普通 shell(curl / git / 编辑器)

前端 2 个:
1. `cd apps/web && bun run dev` — Next.js
2. 普通 shell

### Q2:.env 文件怎么传?

**不通过 git**。
- 后端:你的 `apps/api/.env` 自己保留
- 前端:你的 `apps/web/.env.local` 自己保留
- 新成员加入:从 `.env.example` 抄一份,然后**找队友要 secret 值**(钉钉私聊 / 1Password)

### Q3:能不能 push 到 main?

**不能**。所有改动都走 PR。例外:`docs/` 下的拼写改正等极小事可以(自己决定)。

### Q4:我能改 packages/sdk-node/ 吗?

通常是后端工程师改(它是 API 配套)。前端只在改 SDK 的 demo / 文档时碰。

### Q5:我改了 schema,前端要更新吗?

**通常不直接**——前端读的是 API 返回的 JSON,JSON 字段名不变,前端就不动。
**除非**API 返回结构变了(模式 D),才需要前端跟。

### Q6:CI 红了我该怎么办?

- Lint / 类型错 → 自己改
- Test 失败 → 看日志,可能是测试本身要更新
- 不确定 → 把 PR 标 `[help]`,@ 队友

### Q7:别人的 PR 我什么时候 review?

**24 小时内至少回应一次**(就算只回"我下班前看")。**绝对不要让 PR 超过 72 小时无回复**。

### Q8:发现 bug 是改了别人的代码,该不该告诉他?

直接发 PR + tag 他 review。**好的工程师文化是直接动手**——不是"我帮你 issue 一下你来修"。除非 bug 涉及他正在改的代码,那就先问。

---

## 10. 一条总规则

> **代码一个仓库,所有权按目录分。**
>
> **API 是接口,接口书面约定。**
>
> **沟通最少,信任最大。**

PR / Issue / Branch / Schema 这套机制设计出来就是为了让两个工程师**不需要每天对齐进度**也能配合好。
真要每天对齐进度,就说明哪里出了问题——回头改流程,而不是开更多会。

---

## 附:典型一周节奏

| Day | 后端 | 前端 | 你 |
|---|---|---|---|
| 周一 | rebase main · 起新 branch · 早 push WIP | 同 | 周报 · 写 issue · 回 community |
| 周二 | 写代码 · review 前端昨天的 PR | 写代码 · review 后端昨天的 PR | 周二中午同步会(45min)|
| 周三 | merge PR · 拉下个 task | 同 | 写 1 篇内容 |
| 周四 | 写代码 / review | 同 | review intent 不 review 实现 |
| 周五 | merge final PR · staging 验证 | 同 | 双周 RFC review · staging tour |
| 周末 | **不工作**(除紧急)| 同 | 可选:看 metric / 想下周方向 |

---

## 附:沟通频次模板

**绝对必要时**(用 @ / call):
- 我在改 X 文件,你也要改吗?
- 我准备改 API 契约,你 sign-off?
- staging 挂了
- 我请假今天 / 这周末

**可以发但不强求回复**(贴在群里):
- "我开了 PR #42,前端帮看下命名"
- "merge 了 commit X,你 rebase 一下"

**绝对不要**:
- 每天问"今天什么进度"
- 每天问"那个 issue 我是不是该做"

---

**这份文档欢迎反馈 / PR 改**。它不是法律,是大家用得舒服的协作惯例。
