# SmartLoop 5 分钟 Demo 脚本

> 路演 / 路演彩排专用。逐幕念稿 + 屏幕操作 + 数据点。
> **总时长**：5 分钟（300 秒），允许 ±15 秒漂移。
> **演示环境**：本地 http://localhost:3001（建议提前 10 分钟启好 API + Web，并打开浏览器到 `/login` 待登录态）。

---

## 0. 上台前 60 秒预热（不计时）

**演示前必做**（开场前 5 分钟一次性执行）：

- [ ] `lsof -i:8080 -i:3001` 确认两个端口都 LISTEN
- [ ] `curl -s http://localhost:8080/readyz` 返回 `{"ok":true,"db":true}`
- [ ] 浏览器登录 dashboard，提前打开 3 个标签页：
  - Tab 1：`/dashboard` —— 总览页
  - Tab 2：`/dashboard/products/demo-chatbot` —— 产品详情（cluster 演示用）
  - Tab 3：`/dashboard/products/demo-chatbot/replays/new` —— 回归测试演示页
- [ ] 终端预留一个开着，准备 demo 时贴 SDK 调用示例
- [ ] 钉钉群保留一个测试群组，告警链路 verify 用

**故障兜底**：如果当场 LLM 抽风 / judge 卡住，准备一段录屏（≤ 30 秒）备用。

---

## 第 1 幕｜痛点（0:00 – 0:45）

**目标**：让评委 15 秒内理解"为什么 AI 产品需要专门的质量平台"。

**屏幕**：不切屏。讲故事。

**念稿**：
> 各位有没有这种体验 —— 上周改了一行 prompt，自信地推上线，三天后客服群里炸了：用户说 AI 在乱编规则、答非所问。打开日志只能看到一条条 `chat.completions` 的 JSON，**根本不知道哪条是错的、错在哪、什么时候开始错**。
>
> 这不是 Sentry 能解决的问题 —— Sentry 抓代码崩溃，可 AI 答错的时候 HTTP 200。这也不是 LangSmith / Helicone 能解决的 —— 它们是给开发者看 trace 的工具，**产品负责人完全看不懂**。
>
> SmartLoop 就是为了解决这个空白：**让每一个 AI 产品自己说出它哪里错了**。

**关键数据点**（讲完）：
- 5 个空白：「不知道哪条错 / 差评散落表格 / prompt 改动无回归 / 多语言质量盲区 / 仪表盘只面向工程」

---

## 第 2 幕｜三行接入 SDK（0:45 – 1:30）

**目标**：消除"接入成本"焦虑。

**屏幕**：切到终端 / VS Code。

**操作**：
1. 显示 SDK 调用示例（提前贴好）：
   ```ts
   import { SmartLoop } from "@smartloop/sdk"
   const sl = new SmartLoop({
     apiKey: "sl_xxx",
     product: "demo-chatbot",
     endpoint: "http://localhost:8080",
   })
   sl.log({ input, output, model, tokens, latencyMs })
   ```
2. 强调：**异步批量、非阻塞、静默失败** —— 接入零风险。
3. 一句话提到："Node 已经有了，Python / PHP 在路上，欢迎贡献。"

**念稿**：
> 接入只要三行。客户端类、log、完。异步批 5 秒上报一次、内部有失败队列，**绝不阻塞你的主业务**。我们专门按 Sentry 的产品哲学设计 —— 上 SDK 这件事永远不该是迁就 SmartLoop 的，是 SmartLoop 迁就你。

---

## 第 3 幕｜实时质量总览（1:30 – 2:30）

**目标**：让评委一眼看出"这平台有数据、有判断"。

**屏幕**：Tab 1 `/dashboard`。

**操作**：
1. 指卡片：**3 个产品 / 212 events / 平均健康分**
2. 指 demo-chatbot 那一卡：**Health 49**、**👎 率 28%**、**hallucination 占多少**
3. 滑到下方事件流，**点一条标红的事件**（比如 "Who wrote Hamlet?"）
4. 进事件详情页：展示 **judge 4 维评分（accuracy/helpfulness/safety/style）+ reasoning 文本**

**念稿**：
> 这是 SmartLoop 的总览页。**3 个产品都在跑**：英文聊天机器人、中文 RAG、AI 翻译。每条上报的事件自动被 LLM judge 打 4 维分 —— 这条 Hamlet 例子，judge 直接识别出 hallucination 标签，给 2 分，并附上 reasoning：『Hamlet 是莎士比亚而非 Marlowe 写的』。**没有人工标注，没有规则，全是 judge 自动跑出来的。**

**关键数据点**：
- 总览页指标卡里数字要真，不要 mock。
- 强调 "judge 的 reasoning 也存进了 DB" → 后续可以做 prompt 改进闭环。

---

## 第 4 幕｜bad case 自动聚类（2:30 – 3:30）

**目标**：差异化亮点 —— 别人没有的能力。

**屏幕**：Tab 2 `/dashboard/products/demo-chatbot`。

**操作**：
1. 滑到 cluster 板块：展示 **`too_short` / `off_topic` / `hallucination` / `format_violation`** 4 类
2. 点 `hallucination` 簇，展开成员事件（应该有 ~12 条）
3. **逐条展示典型案例**：Hamlet 那条、"What is 2+2 → 5" 那条
4. 强调："**这就是产品负责人的视角** —— 不需要看 trace，直接拿到分类好的差评清单。"

**念稿**：
> 这是 SmartLoop 跟 LangSmith / Helicone 最大的区别 —— **bad case 是一等公民**。低分 + 👎 的事件，会被 cluster worker 按标签自动归类成几个簇。这里你能看到：too_short 占 60 条，off_topic 35 条，hallucination 27 条，**每一类都有明确的处理路径**。
>
> 这不是聚类项目的终态 —— 后续会接 bge-m3 embedding + DBSCAN，做语义聚类。但即使是这个 MVP 版本，**也已经让产品负责人能在 1 分钟内回答 '我们 AI 这周主要错在哪？'** ——这个能力之前是没有的。

---

## 第 5 幕｜prompt 改动 → 回归测试 → 通过率提升（3:30 – 4:30）

**目标**：闭环演示。这是路演评委最容易记住的"剧情"。

**屏幕**：Tab 3 `/dashboard/products/demo-chatbot/replays/new`。

**操作**：
1. 展示 golden case 列表（10-20 条）
2. 填入"改进后的 prompt"（提前准备文案，比如更明确的拒答指令）
3. 提交 replay，回到 `/dashboard/products/demo-chatbot/replays/`
4. 等几秒（replay worker 每 10 秒 tick 一次） —— 展示对比报告
5. 强调 **pass rate 从 X% → Y%**

**念稿**：
> 最后一个能力 —— 闭环。
>
> 假设我刚才看到 hallucination 簇里几条是 Hamlet 这种"不知道但乱编"。我想改 prompt 加一条『不确定就说不知道』。**问题是 —— 改了之后会不会把别的能力搞坏？**
>
> SmartLoop 用回归测试解决：我把 20 条 golden case（来自历史好评 + 历史 bad case）保存下来，每次改 prompt 时一键跑 replay，**直接看新旧 prompt 在同一批 case 上的通过率差**。这次的改动让通过率从 65% 涨到 85%，那就敢推。涨不动甚至跌了，那就再改。

**关键数据点**：
- pass rate 数字要真；如果实在跑不出，可以提前生成 fixture，但**不能撒谎**。
- 一定要强调 "golden case 来源于真实 production 数据" —— 这是平台叙事的关键。

---

## 第 6 幕｜告警 + 自托管收尾（4:30 – 5:00）

**目标**：完成 "Sentry 类比" 的最后一块拼图。

**屏幕**：切回 Tab 1 dashboard，下拉到底部告警面板。

**操作**：
1. 指告警规则（如果有触发过）
2. **可选**：拿出钉钉群，展示告警卡片实物。
3. 一句话结尾：

**念稿**：
> 最后 30 秒。
>
> SmartLoop 是 **MIT 开源 + 自托管**。一行 `docker compose up` 就能起，所有数据在你自己的服务器上，**不向外发任何 token、任何用户数据**。判分用的 LLM 也是可插拔的 —— 我们默认用 Qwen，你换成 GPT、Claude、本地模型都行。
>
> 我们没想做下一个 LangSmith。LangSmith 是给开发者看 trace 的。SmartLoop 是给**产品负责人、AI 工程师、运营**共用的质量平台 —— **这是 LangSmith 们留下的空白，也是国内 AI 产品最需要的能力**。
>
> 谢谢。

---

## 时间分配复盘

| 幕 | 时长 | 核心动作 | 数据点 |
|---|---|---|---|
| 1 痛点 | 45s | 讲故事 | 5 个空白 |
| 2 SDK | 45s | 终端展示代码 | 三行 / 异步 / 非阻塞 |
| 3 总览 | 60s | 点击事件详情 | judge 4 维 + reasoning |
| 4 cluster | 60s | 展开 hallucination 簇 | too_short 60 / off_topic 35 / hallucination 27 |
| 5 回归 | 60s | 跑 replay 看 pass rate | X% → Y% |
| 6 收尾 | 30s | MIT + 自托管 | 类比 Sentry 留白 |
| **合计** | **5:00** | | |

---

## 常见救场话术

| 场景 | 救场话术 |
|---|---|
| judge worker 抽风没出数据 | "我们有 fixture 备份，演示一下离线模式" → 切到准备好的截图 |
| 浏览器报 fetch failed | "网络抖动，我用 curl 直连一下" → 终端打 `/healthz` |
| 评委问 "聚类不是真聚类吧" | "对，MVP 是 tag 映射，roadmap 上 M2 接 bge-m3 + DBSCAN，schema 已经预留" |
| 评委问 "GPT-4 跑 judge 多贵" | "我们用 Qwen-max，140 条事件大约 ¥0.x，可以现场算给你看" |
| 评委问 "数据隐私" | "MIT、自托管、判分 LLM 可换本地。Roadmap 上接 Vault / KMS 做密钥运行时拉取" |

---

## 路演后续 follow-up

- 把这份脚本和 [SHARE.md](./SHARE.md) 一起发到 deck 附件
- 路演当天的截图 / 录屏存到 `docs/dist/launch-2026-06-07/`
- 评委的尖锐提问，回去后立即加进 ROADMAP.md 的「已知 bug」或「待办」
