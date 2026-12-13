# 04 - 前后端分离与 Tauri 演进架构

## 1. 架构原则

1. **前后端分离（不使用 Next.js 全栈）**：
   - 前端负责界面渲染、可视化图表、本地缓存与客户端交互预览。
   - 后端作为独立 HTTP API 服务，负责题库与作答记录持久化、FSRS 调度状态同步以及 AI 流式代理转发。
2. **比赛 Web 优先，保留向 Tauri 迁移的路径**：
   - 比赛阶段以独立 Web 前端配合独立后端服务部署，评审无需安装即可直接访问。
   - 前端所有数据读写与 AI 调用统一通过 Service / Adapter 抽象层发出，不把 `fetch` 或 `invoke` 散落在 UI 组件里，后续接入 Tauri 桌面端（Rust / SQLite）时只需替换适配器实现。

---

## 2. 技术栈选型

### 2.1 前端（`apps/web`）
- **构建与框架**：Vite + React 19 + TypeScript（支持纯静态构建，可直接用于 Web 部署或作为 Tauri 的 `frontendDist`）
- **UI 与样式**：Tailwind CSS + **Base UI (`@base-ui/react`) + shadcn/ui**
- **状态管理**：Zustand（UI、练习会话与临时编辑状态）+ TanStack Query（远程同步、请求去重与后台重验）
- **数据可视化**：Recharts（趋势与遗忘衰减曲线、分布图）+ 定制 SVG（考场预期得分仪表盘）
- **本地存储**：`IndexedDB`（`Dexie` 封装，作为本地主数据源与待同步队列）+ `localStorage`（主题、字号、动效等轻量偏好）

### 2.2 后端（`apps/server`）
- **运行时与语言**：**Node.js 20 + TypeScript**（匹配 TRAE「一键部署」单端口单进程契约，生产环境同时托管前端 `dist/` 与 `/api/*`）
- **Web 框架**：**Hono**（配合 `@hono/node-server` 运行与托管静态资源，原生支持 SSE 流式响应）
- **数据库中间件与驱动**：**Drizzle ORM + `mysql2`**（通过 `Repository` 接口封装在数据源层内部，当前对接 TiDB Cloud MySQL，后续切 PostgreSQL / SQLite 时仅替换 Schema 与驱动实现）
- **AI 与 OCR 能力**：后端集成 **Vercel AI SDK**（`ai` + `@ai-sdk/openai` / `@ai-sdk/openai-compatible` / `@ai-sdk/anthropic`），统一支持 **OpenAI** 与 **Anthropic** 规范的主流模型，提供流式题目转换、解析、变式题生成、多轮 AI 问答与自定义 Prompt 预设，以及基于 VLM 的截图 OCR 识图接口（后续可按需扩展独立 OCR API）

### 2.3 共享包（`packages/shared`）
- 纯 TypeScript 包，由 pnpm workspace 与 `apps/*` 一起管理，前后端共同依赖：数据契约 Schema、判题、`FSRS` 调度与预测、文本相似度、结构化文件解析（JSON / TOML / CSV）。边界与依赖规则见第 6 节。

---

## 3. 前端数据层：抽象契约 + 本地优先缓存

前端数据层分两部分设计：**RuntimeAdapter** 隔离底层传输方式，**Zustand + Dexie + TanStack Query** 三层协作实现本地优先读写。两层之间没有耦合，业务代码只接触抽象接口和本地状态。

### 3.1 抽象契约（RuntimeAdapter）

前端所有数据读写与 AI 调用统一通过 `RuntimeAdapter` 接口发出，UI 组件不直接 `fetch` 或 `invoke`：

![RuntimeAdapter + 本地优先缓存层架构](./assets/runtime-adapter.svg)

五层自顶向下：

| 层 | 组件 | 职责 |
| --- | --- | --- |
| 界面层 | UI Components / Pages | 渲染与交互 |
| 内存态 | Zustand | 刷题会话、选中选项、弹窗/筛选等瞬时状态 |
| 远程同步 | TanStack Query | 请求去重、后台重验、按 Key 精细失效 |
| 本地持久化 | Dexie (IndexedDB) | 本地主库 + mutation_queue |
| 抽象边界 | RuntimeAdapter → 三种适配器 | 统一契约，实现可替换 |

三种适配器：

- **WebHttpAdapter**：当前比赛交付形态，对接独立后端 HTTP API + MySQL。
- **LocalStoreAdapter**：Dexie IndexedDB + localStorage，承载本地题库、mutation_queue、Key 配置。
- **TauriIpcAdapter**（预留）：后续桌面端迁移形态，`invoke()` + 本地 SQLite。

迁移 Tauri 时只需新增适配器实现，上层页面和组件零改动。

### 3.2 本地优先缓存（Dexie + TanStack Query）

不引入 Redis。前端以 Dexie 作为本地主数据源，TanStack Query 负责远程同步，Zustand 负责内存态。读写链路如下：

![本地优先读写链路](./assets/local-first-flow.svg)

**读链路（先本地，后远程）**：

1. 启动时先读 Dexie 快照写入 Zustand，页面立即渲染。
2. 首屏只加载 projects、今日计划、最近 activity 和 preferences；questions 按页面按需加载（今日练习、题目管理、AI 助手），Dashboard 不全量拉取。
3. TanStack Query 在后台静默拉取服务端最新数据（stale-while-revalidate），写回 Dexie 并更新 Zustand。刷新按实体合并：有未同步改动的 bank/question 保留本地值，其余实体直接采用服务端结果；activity 不入队列，始终跟随服务端。
4. 写入快照前在同一事务里比对队列签名，取数期间若又产生了编辑，整轮刷新作废，交给下一轮，避免旧数据覆盖刚做的修改。

**计划计算归属**：`POST /plan` 接收 `{ days, minutes, moves, offset }`，服务端用全量题目与作答记录按 FSRS 收益和目标分权重排出每日队列，并支持多日模拟；日界线按客户端时区偏移（`offset` 分钟）切分，未传时退回 UTC，避免东八区凌晨把“今天”算成前一天。前端 `usePlan` 只带本地偏好（每日时长、手动排期）缓存结果，题目内容与计划解耦。

**写链路（先本地提交，后台异步同步）**：

1. 用户操作（答题、修改题目、调整计划）→ 立即更新 Zustand + Dexie → 追加 mutation_queue → 界面完成反馈。
2. 增删改后只局部更新对应实体，并按 Query Key 失效（`["questions", owner]`、`["plan", ...]`），不再全量 reload。
3. 同步 worker 异步消费 mutation_queue：成功则删除队列项；暂时性失败保持顺序等待重试；4xx 拒绝跳过该条但保留在队列；重试耗尽的条目同样保留，侧栏显示待同步条数。
4. 同一实体的连续修改在队列内合并（多次 update 合并为一次补丁，update 后紧跟 delete 则只保留 delete）；发送期间又有新编辑时，仅在队列行未变化时才删除，避免丢掉新 payload。

**必须等服务端确认的操作**不走乐观提交：登录注册、权限校验、AI 流式请求、OCR 识图、唯一性校验。这些直接等待服务端返回。

---

## 4. 核心数据模型（前后端共享契约）

具体数据源与中间件隔离设计见 [05 - 数据源设计与分层解耦](./05-data-source.md)，核心业务实体如下：

| 实体 | 职责 | 关键字段说明 |
| --- | --- | --- |
| `User` | 账号 | `id`、`username`、`passwordHash`、`createdAt`（简单账密注册，无需邮箱） |
| `ApiKeyConfig` | 模型 Key 配置 | `id`、`name`、`provider`（`openai` / `openai-compatible` / `anthropic`）、`baseUrl`、`model`、`apiKey`、`storageScope`（`remote` / `local`）；`remote` 由服务端加密落库，`local` 只存浏览器 `IndexedDB` |
| `QuestionBank` | 题库（对应一个独立复习项目） | `id`、`userId`、`name`、`description`、`studyPlan`（可选）、`createdAt`、`updatedAt` |
| `Question` | 题目 | `id`、`bankId`、`type`（单选/多选/判断/简答/填空）、`content`、`options`（JSON 数组）、`answer`、`explanation`、`tags` |
| `QuestionRecord` | 作答记录 | `id`、`bankId`、`questionId`、`userAnswer`、`isCorrect`、`rating`（`FSRS` 评分 1–4）、`responseMs`、`answeredAt` |
| `MemoryState` | `FSRS` 记忆状态 | `bankId`、`questionId`、`due`、`stability`、`difficulty`、`state`、`reps`、`lapses`、`lastReviewedAt` 等，与 `ts-fsrs` 的 `Card` 字段一一对应，整体存取 |
| `StudyPlan` | 项目复习规划 | `bankId`、`targetAt`（目标日期时间戳）、`targetScore`、可选 `dailyMinutes` |
| `ConfusableGroup` | 近似易混题组（前端运行时计算，不落库） | `bankId`、`questionIds`、`similarity`；差异高亮在打开对照视图时现算 |
| `AiChatSession` | AI 多轮对话与预设 | `id`、`userId`、`bankId`、`questionId`（可选）、`promptPreset`、`messages`、`updatedAt` |
| `UserPreferences` | 本地偏好设置 | 主题、字号缩放、字体族、减少动效、错题移出连对阈值、当前选用的 Key ID |

---

## 5. 后端 API 边界概览（RESTful + SSE）

| 模块 | 接口示例 | 说明 |
| --- | --- | --- |
| 账号与 Key | `POST /api/auth/register`, `POST /api/auth/login`, `GET/POST /api/keys` | 简单账密注册登录；管理存放在远端的 API Key |
| 题库与项目规划 | `GET /api/banks`, `POST /api/banks`, `DELETE /api/banks/:id` | 多项目（题库）隔离 CRUD、复习规划与错题连对阈值设置 |
| 题目与导入导出 | `POST /api/banks/:id/questions/import`, `GET /api/banks/:id/export`, `POST /api/ocr` | 接收前端解析好的题目草稿，服务端再校验、查重后批量入库；JSON / CSV 导出；VLM OCR |
| 练习与提交 | `GET /api/banks/:id/study-queue?targetAt=...`, `POST /api/practice/submit` | 按目标日期和 `FSRS` 优先级获取待刷队列；支持提前交卷与更新 `MemoryState` |
| 复习计划 | `POST /api/plan` | 服务端用全量题目与作答历史推演每日队列（多日模拟、手动排期、每日时长）；前端首屏无需加载题目 |
| 预测与统计 | `GET /api/banks/:id/forecast?targetAt=...`, `GET /api/banks/:id/stats` | 返回预期得分、正确率趋势、题型分布与活动时间线（预测与前端时间滑块共用 `packages/shared` 同一套函数） |
| AI 服务 | `POST /api/ai/convert`, `POST /api/ai/explain`, `POST /api/ai/chat` (SSE) | 使用远端 Key（按 ID 读取）或本地 Key（随单次请求在请求头传入），支持流式转换、解析与多轮辅导对话 |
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
| `packages/shared` | 无副作用的领域逻辑与数据契约，前后端运行同一份代码 | 仅纯 TS 库（`zod`、`ts-fsrs`、`smol-toml`、`papaparse`、`nanoid`） |
| `apps/web` | 界面、交互、本地缓存，以及需要即时反馈的本地计算 | `packages/shared` + 前端库 |
| `apps/server` | 鉴权、持久化、AI 转发与一切需要读库或持有密钥的操作 | `packages/shared` + 后端库 |

- 依赖方向只能是 `web` / `server` → `shared`。`shared` 不得引入 React、DOM、Node API 或数据库驱动，保证迁移 Tauri 时可原样复用。
- 前后端之间只通过 `shared` 中的 Zod Schema 约定数据结构；`server` 内部再按 [05 - 数据源设计](./05-data-source.md) 的 Repository 分层。
- 同一逻辑若前后端都要执行（如 `FSRS` 更新、导入校验），以服务端结果为准，前端结果仅用于即时预览。

### 6.2 自研共用模块

| 模块 | 所在位置 | 职责与边界 | 使用场景 |
| --- | --- | --- | --- |
| **导入流水线** | `shared`（解析、规范化）、`web`（预览编辑）、`server`（AI 转换、OCR、入库） | 每种来源只写一个 Parser，输出统一的 `QuestionDraft[]`，之后统一经过：规范化（填空占位符识别、中英文字段名映射）→ Zod 校验 → 预览与行内编辑 → 提交后服务端再校验、精确/近似查重、批量入库。结构化文件解析（JSON、TOML、CSV）在前端执行，非规范粘贴文本的 AI 转换与截图 OCR 在服务端执行。 | 手动录题、文件导入（含油猴脚本导出的 JSON）、AI 转换、OCR |
| **题目渲染与判题** | `web`（渲染组件）、`shared`（判题） | `MarkdownMathRenderer` 统一渲染题干、解析与 AI 对话；五类题型判分、题目/选项乱序及乱序后的答案下标映射为 `shared` 纯函数。 | 练习、错题重刷、每日队列、易混对照、题库预览、变式题试做 |
| **`FSRS` 调度与目标日期预测** | `shared` | 封装 `ts-fsrs`，补上它没有的部分：作答结果到评分的映射（客观题答错 → Again、答对 → Good；简答题由用户自评四档；作答时长修正作为可调参数）、目标时刻保留率 $R(t_{\text{target}})$、预期得分、按 $\Delta R$ 排序的优先队列与多项目每日分配。前端用于时间滑块即时重算，服务端在提交作答时用同一函数更新 `MemoryState`。 | 总览看板、得分预测、时间滑块、每日待刷队列 |
| **文本相似度内核** | `shared`（算法）、`web`（易混聚类）、`server`（近似查重） | 字符 n-gram + Jaccard 相似度。相似度超过阈值且答案相同视为近似重复，答案不同视为易混题。易混分组由前端在 Web Worker 中按题库现算，不落库。 | 导入查重、易混题聚类 |
| **AI 网关与 Key 解析** | `server` | 远端 Key 按 ID 读库并解密；本地 Key 随单次请求通过请求头传入，只在内存中使用，不落库、不写日志。统一经 Vercel AI SDK 分发到三种协议，集中处理 SSE 流式输出、结构化输出校验、超时与错误映射。用户自定义 `baseUrl` 需做 SSRF 校验：生产环境仅允许 `https`，拒绝解析到内网、回环与链路本地地址。 | AI 转换、解析、变式题、语义查重、多轮辅导、OCR |
| **账号与项目隔离守卫** | `server` | JWT 中间件解析 `userId`；Repository 方法签名强制要求传入 `userId`；带 `bankId` 的路由统一经过归属校验中间件，不在各路由里各自校验。 | 所有数据读写接口 |
| **命令注册表** | `web` | 一份声明式命令列表（ID、标题、快捷键、作用域、处理函数），同时生成 `Ctrl/Cmd + K` 面板条目、快捷键绑定与按键提示文案；输入框聚焦时的快捷键屏蔽交给 `react-hotkeys-hook`。 | 刷题快捷键、全局命令面板、弹窗快捷键 |

### 6.3 开源库选型

框架级依赖（React、Hono、Drizzle、Vercel AI SDK 等）见第 2 节，此处只列工具库。

| 能力 | 选用库 | 所在位置 | 在本项目中的职责 |
| --- | --- | --- | --- |
| `FSRS` 算法 | `ts-fsrs` | `shared` | 记忆状态更新与保留率计算 |
| 数据契约校验 | `zod`（服务端经 `@hono/zod-validator` 接入路由） | `shared` | API 入参、导入草稿与 AI 结构化输出共用同一套 Schema |
| TOML / CSV | `smol-toml`、`papaparse` | `shared` | 解析与序列化；CSV 导出需手动在开头加 `\uFEFF`（UTF-8 BOM），`papaparse` 不会自动添加 |
| 主键生成 | `nanoid` | `shared` | 应用层生成跨数据库通用的 ID，导入草稿在前端即可分配 |
| 差异高亮 | `diff`（jsdiff） | `web` | 易混题对照时高亮差异片段。中文先用 `Intl.Segmenter` 分词再调用 `diffArrays`，或直接 `diffChars`；默认的 `diffWords` 会把整句中文当成一个词 |
| Markdown 与公式 | `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` + `katex` | `web` | 渲染表格、代码块与 LaTeX 公式 |
| 命令面板与快捷键 | `cmdk`（配合 shadcn `Command`）、`react-hotkeys-hook` | `web` | 命令注册表的面板与按键绑定实现 |
| 文件拖拽上传 | `react-dropzone` | `web` | 题库文件与 OCR 截图的拖拽上传与类型过滤 |
| 图表 | `recharts` | `web` | 正确率趋势、遗忘衰减曲线、题型分布 |
| 浏览器存储 | `dexie` | `web` | 封装 `IndexedDB`：本地主数据源、待同步队列（`mutation_queue`）、录题草稿、本地 Key |
| 远程同步与请求缓存 | `@tanstack/react-query` | `web` | 请求去重、stale-while-revalidate 后台重验、按 Key 精细失效、异步 Mutation 重试 |
| 鉴权与加密 | Hono 内置 `hono/jwt` + `node:crypto` | `server` | JWT 签发校验（存于 `httpOnly`、`SameSite=Lax` Cookie）；`scrypt` 密码哈希；AES-256-GCM 加密远端 Key |
