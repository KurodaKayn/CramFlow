# 04 - 前后端分离与 Tauri 演进架构

## 1. 架构原则

1. **前后端分离（不使用 Next.js 全栈）**：
   - 前端负责界面渲染、可视化图表、本地缓存与客户端交互预览。
   - 后端作为独立 HTTP API 服务，负责题库与作答记录持久化、FSRS 调度状态同步以及 AI 流式代理转发。
2. **比赛 Web 优先，保留向 Tauri 迁移的路径**：
   - 比赛阶段以独立 Web 前端配合独立后端服务部署，评审无需安装即可直接访问。
   - 应用 API 和工作区缓存通过适配器访问。Tauri 可复用界面与查询逻辑；要脱离云端运行，还需实现本地服务与 SQLite 仓储。

---

## 2. 技术栈选型

### 2.1 前端（`apps/web`）
- **构建与框架**：Vite + React 19 + TypeScript（支持纯静态构建，可直接用于 Web 部署或作为 Tauri 的 `frontendDist`）
- **UI 与样式**：Tailwind CSS + Base UI + shadcn/ui；i18next 和 react-i18next 提供中英文界面，控件和视觉约定见 [03 §3](./03-product-capabilities.md#3-界面约定)。
- **状态管理**：Zustand（UI、练习会话与临时编辑状态）+ TanStack Query（远程同步、请求去重与后台重验）
- **数据可视化**：Recharts（趋势与遗忘衰减曲线、分布图）+ 定制 SVG（考场预期得分仪表盘）
- **本地存储**：`IndexedDB`（`Dexie` 封装，作为本地主数据源与待同步队列）+ `localStorage`（主题、字号、动效等轻量偏好）

### 2.2 后端（`apps/server`）
- **运行时与语言**：**Node.js 20 + TypeScript**（匹配 TRAE「一键部署」单端口单进程契约，生产环境同时托管前端 `dist/` 与 `/api/*`）
- **Web 框架**：**Hono**（配合 `@hono/node-server` 运行与托管静态资源，原生支持 SSE 流式响应）
- **数据库中间件与驱动**：**Drizzle ORM + `mysql2`**（通过 `Repository` 接口封装在数据源层内部，当前对接 TiDB Cloud MySQL，改用 SQLite 时需替换仓储实现、迁移脚本与事务策略）
- **AI**：通过 OpenAI 兼容接口调用模型。对话使用 Vercel AI SDK 流式生成，支持只读题库检索。文本转换与截图识别返回完整 JSON。

### 2.3 共享包（`packages/shared`）
- 纯 TypeScript 包，由 pnpm workspace 与 `apps/*` 一起管理，前后端共同依赖：数据契约 Schema、`FSRS` 调度与目标日期预测、文本相似度、结构化文件解析（JSON / CSV）。边界与依赖规则见第 6 节。

---

## 3. 前端数据层：抽象契约 + 本地优先缓存

前端数据层分两部分设计：**RuntimeAdapter** 隔离底层传输方式，**Zustand + Dexie + TanStack Query** 三层协作实现本地优先读写。两层之间没有耦合，业务代码只接触抽象接口和本地状态。

### 3.1 抽象契约（RuntimeAdapter）

`RuntimeAdapter` 在一个装配点组合三项能力：`request` 处理 JSON，`stream` 返回增量字节流，`local` 读写工作区快照与待同步队列。Web 使用 `WebHttpAdapter` 对接同源 `/api`，使用 Dexie 实现 `LocalStoreAdapter`。HTTP 错误保留状态码供同步队列区分拒绝和暂时失败。浏览器直连模型、设备密钥和轻量偏好不走应用 API。

| 迁移 App 可保留 | 当前 Web 方案的取舍 |
| --- | --- |
| 组件、i18n、Zustand、Query 的缓存键与失效规则 | 路径和方法仍按 HTTP 定义；Tauri IPC 需要映射命令、错误与流事件 |
| 快照、队列合并、按用户隔离、并发写保护 | IndexedDB 适合浏览器；切 SQLite 要重写本地读写及迁移，纯本地模式可省去云同步 |
| 题目校验、记忆计算、选题规则及测试用例 | 选题与判题目前在服务端；离线 App 需移植或共享这些逻辑。云端连接池仅服务远程数据库 |

`TauriIpcAdapter` 尚未实现。保留云端的 App 可先沿用现有服务，不必为了换界面同步更换数据库。

### 3.2 本地优先缓存（Dexie + TanStack Query）

Dexie 保存最近一次工作区快照和待同步改动，Zustand 管理内存状态，TanStack Query 管理计划和练习等请求。云端仍是已提交作答的权威来源。

![本地优先读写链路](./assets/local-first-flow.svg)

**读链路（先本地，后远程）**：

1. 启动时先读 Dexie 快照写入 Zustand，页面立即渲染。
2. 首屏只加载 projects、今日计划、最近 activity 和 preferences；questions 按页面按需加载（今日练习、题目管理、AI 助手），Dashboard 不全量拉取。
3. 工作区通过 `/api/workspace` 后台重验，按需另取题目，写回 Dexie 并更新 Zustand。刷新按实体合并：有未同步改动的 bank/question 保留本地值，其余实体直接采用服务端结果；activity 不入队列，始终跟随服务端。
4. 写入快照前在同一事务里比对队列签名，取数期间若又产生了编辑，整轮刷新作废，交给下一轮，避免旧数据覆盖刚做的修改。

**缓存策略**：TanStack Query 按用户隔离查询。计划和活动的新鲜期为 1 分钟，项目 5 分钟、题目 10 分钟、偏好 30 分钟。新鲜期不是轮询周期。计划在跨日和窗口重新聚焦时重取，提交练习或调整目标后主动失效。练习会话挂载期间不因过期自动重取，离开后立即回收。首屏 `/api/workspace` 聚合项目、活动与偏好，减少网络往返；它与独立 Query 的新鲜期不是同一套读取路径。

**计划计算**：`POST /api/plan` 仅传客户端时差 `offset`（分钟，默认 UTC），返回当天项目和题目 ID。服务端按项目和本轮 `planId` 回放作答历史，用 `ts-fsrs` 重建每题 `Card`，以 `FSRS` 计算考试日不再复习时的保留率与预估分：全库等权平均保留率乘 100，未练题贡献为零；全无记录返回 `null`。

1. 首轮覆盖全库。首次答对隔 10 天，持续答对可等到考前；答错次日必练，改对后按 2、4、8 天安排。考前两天全刷，前一天补漏和错题。
2. 先保留必练题，再按目标分缺口选取已到期的高收益题。ΔR 是假设现在答对一次与不再练习两种情况下考试日保留率的差值。没有历史的题不猜收益，排序值为零。
3. 在每个项目内将所有入选题按 ΔR 降序重排，再分批练习（每批最多 500 题）。模拟结果不写入作答记录。用户看到项目、进度与预估分，不展示算法指标。

**写链路（按操作区分确认方式）**：

1. 部分项目、题目和偏好编辑先更新 Zustand 与 Dexie，再加入待同步队列。计划目标单独走乐观更新、串行提交与失败回滚。答题与批量导入等待服务端确认。
2. 计划变动后主动失效对应查询。批量导入完成后刷新工作区与题目，避免旧快照漏掉新题。
3. 同步 worker 异步消费 mutation_queue：成功则删除队列项；暂时性失败保持顺序等待重试；4xx 拒绝跳过该条但保留在队列；重试耗尽的条目同样保留，侧栏显示待同步条数。
4. 同一实体的连续修改在队列内合并（多次 update 合并为一次补丁，update 后紧跟 delete 则只保留 delete）；发送期间又有新编辑时，仅在队列行未变化时才删除，避免丢掉新 payload。

**AI 不进写入队列**：对话边生成边展示，转换与截图识别等完整结果返回后再校验、预览。

---

## 4. 核心数据模型（前后端共享契约）

具体数据源与中间件隔离设计见 [05 - 数据源设计与分层解耦](./05-data-source.md)，核心业务实体如下：

| 实体 | 职责 | 关键字段说明 |
| --- | --- | --- |
| `User` | 账号 | `id`、`username`、`passwordHash`、`createdAt`（简单账密注册，无需邮箱） |
| `ApiKeyConfig` | 模型 Key 配置 | `id`、`name`、`provider`（`openai-compatible`）、`baseUrl`、`model`、`apiKey`、`storageScope`（`remote` / `local`）；`remote` 由服务端加密落库，`local` 只存浏览器 `IndexedDB` |
| `QuestionBank` | 题库（对应一个独立复习项目） | `id`、`userId`、`name`、`description`、`studyPlan`（可选）、`createdAt`、`updatedAt` |
| `Question` | 题目 | `id`、`bankId`、`type`（单选/多选/判断/简答/填空）、`content`、`options`（JSON 数组）、`answer`、`explanation`、`tags` |
| `QuestionRecord` | 作答记录 | `id`、`bankId`、`questionId`、`userAnswer`、`isCorrect`、`rating`（`FSRS` 评分 1–4）、`responseMs`、`answeredAt` |
| `MemoryState`（`FSRS` 记忆状态） | 计算中间值 | 从练习结果按时间重建 `ts-fsrs` 的 `Card`（稳定性 $S$、难度 $D$、提取概率 $R$），不单独落库 |
| 项目复习规划 | 显式加入、修改和退出 | `planId` 标识本轮计划，`examDate` 与 `targetScore` 指定考试日期和目标分 |
| `ConfusableGroup` | 近似易混题组（前端运行时计算，不落库） | `bankId`、`questionIds`、`similarity`；差异高亮在打开对照视图时现算 |
| `AiChatSession` | AI 多轮对话与预设 | `id`、`userId`、`bankId`、`questionId`（可选）、`promptPreset`、`messages`、`updatedAt` |
| `UserPreferences` | 本地偏好设置 | 主题、字号缩放、字体族、减少动效、错题移出连对阈值、当前选用的 Key ID |

---

## 5. 后端 API 边界概览（RESTful + SSE）

| 模块 | 接口示例 | 说明 |
| --- | --- | --- |
| 账号与 Key | `POST /api/auth/register`, `POST /api/auth/login`, `GET/POST /api/keys` | 简单账密注册登录；管理存放在远端的 API Key |
| 题库与项目规划 | `GET /api/workspace`, `GET/POST /api/projects`, `PATCH/DELETE /api/projects/:id` | 聚合首屏、项目管理和计划调整 |
| 题目与导入导出 | `POST /api/projects/:id/questions`, `GET /api/questions` | 服务端校验后批量入库；JSON / CSV 导出在浏览器内完成 |
| 练习与提交 | `POST /api/practice`, `POST /api/practice/:id/answer`, `POST /api/practice/:id/next` | 按选题顺序建立会话、提交作答、推进进度 |
| 复习计划 | `POST /api/plan` | 返回今日队列和各项目估分，不模拟多日作答 |
| 预测与统计 | `GET /api/projects/:id/memory?at=...` | 按题库历史估算所选日期的分数，区别于本轮计划 |
| AI 服务 | `POST /api/ai/convert`, `POST /api/ai/chat` | 远程模型由服务端读取配置，转换返回 JSON，对话通过 SSE 增量返回文本与引用。本地模型由浏览器直连 |
| 健康检查 | `GET /api/health` | 用于部署探活与状态监控 |

---

## 5.1 生产部署（TRAE 单端口契约）

TRAE FunctionWeb 只跑**一个 Node.js 进程、一个端口**。开发时的前后端双进程架构（Vite 5173 + Hono 3000）在生产环境收敛为一个 Hono 实例：

- **API 路由**：`/api/*` 走 Hono Handler
- **静态资源**：前端 `dist/` 拷到 `server/dist/web-dist/`，Hono 通过 `serveStatic` 托管
- **单端口**：`PORT` 环境变量注入，默认 3000，TRAE 会覆写

```bash
# 一次打全产物，server/dist/ 包含 serve.js + web-dist/
pnpm build:prod

# 本地模拟 TRAE 启动方式
PORT=3000 NODE_ENV=production node apps/server/dist/serve.js
```

**为什么不换 Next.js？** 手动让 Hono 托管静态文件 = Next.js App Router 的 Route Handlers + Static Export 做的事。架构方向不变：前端还是 Vite + React 19，后端还是 Hono + Drizzle，只是生产入口合并为一个进程。

---

## 6. 共用抽象层与开源库边界划分

跨页面、跨前后端复用的逻辑集中成固定模块；与业务无关的底层能力直接用纯 JS/TS 开源库，不引入需要原生编译的包（避免云端 Node.js 20 部署时的 ABI 兼容问题）。

![共用抽象层与开源库边界划分](./assets/shared-modules.svg)

### 6.1 包结构与依赖方向

| 包 | 职责 | 允许依赖 |
| --- | --- | --- |
| `packages/shared` | 无副作用的领域逻辑与数据契约，前后端运行同一份代码 | 仅纯 TS 库（`zod`、`ts-fsrs`、`papaparse`、`nanoid`） |
| `apps/web` | 界面、交互、本地缓存，以及需要即时反馈的本地计算 | `packages/shared` + 前端库 |
| `apps/server` | 鉴权、持久化、AI 转发与一切需要读库或持有密钥的操作 | `packages/shared` + 后端库 |

- 依赖方向只能是 `web` / `server` → `shared`。`shared` 不得引入 React、DOM、Node API 或数据库驱动，保证迁移 Tauri 时可原样复用。
- 前后端之间只通过 `shared` 中的 Zod Schema 约定数据结构；`server` 内部再按 [05 - 数据源设计](./05-data-source.md) 的 Repository 分层。
- 同一逻辑若前后端都要执行（如 `FSRS` 更新、导入校验），以服务端结果为准，前端结果仅用于即时预览。

### 6.2 自研共用模块

| 模块 | 所在位置 | 职责与边界 | 使用场景 |
| --- | --- | --- | --- |
| **导入流水线** | `shared`（解析、规范化）、`web`（预览编辑）、`server`（AI 转换、OCR、入库） | 每种来源只写一个 Parser，输出统一的 `QuestionDraft[]`，之后统一经过：规范化（填空占位符识别、中英文字段名映射）→ Zod 校验 → 预览与行内编辑 → 提交后服务端再校验、精确/近似查重、批量入库。结构化文件解析（仅 JSON、CSV）在前端执行，文本与截图由所选模型转换为 JSON，本地配置由浏览器直连模型，远程配置经服务端转发。 | 手动录题、文件导入（含油猴脚本导出的 JSON）、AI 转换、OCR |
| **题目渲染与判题** | `web`（渲染）、`server`（判题） | 服务端按题型判题，简答由用户自评。普通练习可乱序，今日练习保留计划题序。 | 项目练习、错题重练、今日练习 |
| **`FSRS` 调度与目标日期预测** | `shared` + `server` | 共享层封装 `ts-fsrs`，计算目标时刻保留率 $R(t_{\text{target}})$、预期得分与 $\Delta R$；服务端负责评分、选题、项目内排序和估分。日期滑块请求服务端重算，前端不展示算法指标。 | 总览、项目估分、今日练习 |
| **文本相似度内核** | `shared`（算法）、`web`（易混聚类）、`server`（近似查重） | 字符 n-gram + Jaccard 相似度。相似度超过阈值且答案相同视为近似重复，答案不同视为易混题。易混分组由前端在 Web Worker 中按题库现算，不落库。 | 导入查重、易混题聚类 |
| **AI 对话** | `shared` + `web` + `server` | 共享生成与只读检索逻辑。浏览器直接消费本地模型文本流，远程配置由服务端按 ID 读取并解密，转发增量事件。 | 多轮答疑、题目引用 |
| **账号与项目隔离守卫** | `server` | JWT 中间件解析 `userId`；Repository 方法签名强制要求传入 `userId`；带 `bankId` 的路由统一经过归属校验中间件，不在各路由里各自校验。 | 所有数据读写接口 |
| **命令注册表** | `web` | 一份声明式命令列表（ID、标题、快捷键、作用域、处理函数），同时生成 `Ctrl/Cmd + K` 面板条目、快捷键绑定与按键提示文案；输入框聚焦时的快捷键屏蔽交给 `react-hotkeys-hook`。 | 刷题快捷键、全局命令面板、弹窗快捷键 |

### 6.3 开源库选型

框架级依赖（React、Hono、Drizzle、Vercel AI SDK 等）见第 2 节，此处只列工具库。

| 能力 | 选用库 | 所在位置 | 在本项目中的职责 |
| --- | --- | --- | --- |
| `FSRS` 算法 | `ts-fsrs` | `shared` | 记忆状态更新与保留率计算 |
| 数据契约校验 | `zod`（服务端经 `@hono/zod-validator` 接入路由） | `shared` | API 入参、导入草稿与 AI 结构化输出共用同一套 Schema |
| JSON / CSV | `papaparse` | `shared` | 解析与序列化；CSV 导出需手动在开头加 `\uFEFF`（UTF-8 BOM），`papaparse` 不会自动添加 |
| 主键生成 | `nanoid` | `shared` | 应用层生成跨数据库通用的 ID，导入草稿在前端即可分配 |
| 差异高亮 | `diff`（jsdiff） | `web` | 易混题对照时高亮差异片段。中文先用 `Intl.Segmenter` 分词再调用 `diffArrays`，或直接 `diffChars`；默认的 `diffWords` 会把整句中文当成一个词 |
| Markdown 与公式 | `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` + `katex` | `web` | 渲染表格、代码块与 LaTeX 公式 |
| 命令面板与快捷键 | `cmdk`（配合 shadcn `Command`）、`react-hotkeys-hook` | `web` | 命令注册表的面板与按键绑定实现 |
| 文件拖拽上传 | `react-dropzone` | `web` | 题库文件与 OCR 截图的拖拽上传与类型过滤 |
| 图表 | `recharts` | `web` | 正确率趋势、遗忘衰减曲线、题型分布 |
| 浏览器存储 | `dexie` | `web` | 封装 `IndexedDB`：本地主数据源、待同步队列（`mutation_queue`）、录题草稿、本地 Key |
| 远程同步与请求缓存 | `@tanstack/react-query` | `web` | 请求去重、stale-while-revalidate 后台重验、按 Key 精细失效、异步 Mutation 重试 |
| 鉴权与加密 | Hono 内置 `hono/jwt` + `node:crypto` | `server` | JWT 签发校验（存于 `httpOnly`、`SameSite=Lax` Cookie）；`scrypt` 密码哈希；AES-256-GCM 加密远端 Key |
