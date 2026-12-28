<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/logo-dark.svg">
  <img src="./docs/assets/readme/logo.svg" width="88" alt="CramFlow logo">
</picture>

# CramFlow

**面向短期高强度备考的学习规划与刷题应用**  
把散落的讲义、作业和截图变成可反复刷的题库，用记忆衰减预测告诉你「今天练哪科、现在能考几分」。

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Hono](https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white)](https://hono.dev)
[![Drizzle](https://img.shields.io/badge/Drizzle-ORM-C5F74F?logo=drizzle&logoColor=black)](https://orm.drizzle.team)
[![pnpm](https://img.shields.io/badge/pnpm-workspace-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![License](https://img.shields.io/badge/License-MIT-3DA639)](./LICENSE)

[在线体验](https://37r1m0fon1orw8qbm33.traesite.cn) · [演示视频](https://v.douyin.com/SZ1FGVEE2Dc/) · [开发手记](https://forum.trae.cn/t/topic/615963) · [设计文档](#文档)

</div>

![CramFlow 项目总览与考场得分预测](./docs/assets/readme/overview.jpeg)

## 为什么是 CramFlow

大学期末和背八股是典型的**短期高强度备考**：考完就忘的知识没必要做长期记忆，但考前必须快速突击、拿一个稳妥的分数。实际复习时却常常卡在工具上：

- **作业题无法重刷**：超星学习通交完作业只能静态看对错，没法抽错题反复练。
- **资料散落难整理**：讲义 PDF、Word、截图拼在一起刷，手动遮答案、翻解析，成本极高。
- **顺序刷题记位置**：刷久了记住的是「第 3 题选 C」，不是知识点；题干相近的题换个问法就记串。
- **多科并行难统筹**：几门课压在一起，不知道每天先练哪科，更不知道当前水平能考几分。

CramFlow 用**多项目隔离**管理每门课，用 **FSRS** 按考试日期预测记忆保留率并优先安排高收益题目，用 **文本相似度聚类**自动揪出易混题，把复习时间花在真正能提分的地方。

## 核心功能

### 1. 面向考试日期的复习规划与考场得分预测

每个题库（项目）可单独设置考试日期和目标分。系统根据每道题的作答历史重建记忆状态，推算考试日的保留率，并换算成百分制「若不再练习的预期得分」；拖动日期滑块即可查看不同日期的分数衰减。

每日队列按「首轮覆盖全库、错题次日再练、考前两天全刷、前一天补漏」筛选，再按**边际收益 $\Delta R$** 在项目内降序排列，优先练习提分收益最高的题目。界面只展示项目进度与预估分，不向用户暴露算法术语。

| 复习规划 | 项目概览与分数预测 |
| --- | --- |
| ![复习规划](./docs/assets/readme/plan.jpeg) | ![项目概览与分数预测](./docs/assets/readme/overview.jpeg) |

### 2. 易混题自动发现与同屏差异辨析

前端在 Web Worker 中实时计算字符 n-gram + Jaccard 相似度，自动把「题干高度相似但答案不同」的题目归为易混组。支持左右并排对照、关键差异片段高亮，并可直接发起对比专项练习。

![易混辨析](./docs/assets/readme/confusable.jpeg)

### 3. 防背位置的练习流与错题闭环

- 题序乱序与选项独立乱序可分别开启，乱序后答案与解析引用自动重映射，解析里写死的「选 B」不会错位。
- 做错的题自动进入错题本，支持自定义「连续答对 N 次才移出」，避免蒙对一次就掩盖薄弱点。
- 全键盘作答（`A–D` / `1–4` 作答、`Enter` 确认）、`Ctrl/Cmd + K` 全局命令面板、Markdown + KaTeX 公式渲染，以及答题进度断点恢复。

![错题本](./docs/assets/readme/wrongbook.png)

### 4. 多源题库汇聚、去重与 AI 转题

覆盖单选、多选、判断、填空、简答五类题型，支持 JSON / CSV 导入导出、粘贴文本 AI 转题、截图 OCR 识图，以及超星学习通作业与考试导出油猴脚本（[chaoxing.user.js](./apps/web/public/chaoxing.user.js)）。

所有导入路径统一进入预览与行内编辑，自动精确查重与近似查重；单题格式有误时单独提示，不阻塞整批导入。

![导入预览](./docs/assets/readme/import.jpeg)

### 5. AI 学习助手与双模密钥管理

内置 AI 学习助手，支持围绕单题追问与只读检索题库，回答随生成流式展示并附带题目引用。模型密钥支持两种存放方式：

- **远端加密**：AES-256-GCM 加密落库，随账号跨设备同步。
- **仅本地**：只保存在浏览器 IndexedDB，由浏览器直连模型，Key 不经过 CramFlow 后端。

![AI 学习助手](./docs/assets/readme/ai-assistant.jpeg)

## 技术架构

前后端分离的 pnpm Monorepo：Vite + React 19 前端，Hono + Drizzle + MySQL（TiDB Cloud）后端，共享包承载数据契约、FSRS 调度与文本相似度等纯 TypeScript 领域逻辑。生产环境收敛为单进程单端口，同时托管静态前端与 `/api/*`，并保留向 **Tauri 桌面端**迁移的扩展空间。

![共用抽象层与开源库边界划分](./docs/assets/shared-modules.svg)

| 层级 | 技术选型 |
| --- | --- |
| 前端（`apps/web`） | Vite 7、React 19、TypeScript、Tailwind CSS 4、Base UI / shadcn、Zustand、TanStack Query、TanStack Router、Dexie（IndexedDB）、Recharts、i18next |
| 后端（`apps/server`） | Node.js 20、Hono、Drizzle ORM、mysql2、Vercel AI SDK、Zod、tsup |
| 共享（`packages/shared`） | Zod、ts-fsrs、papaparse、nanoid，以及自研的 FSRS 预测、n-gram 相似度与导入流水线 |
| 数据层 | 本地优先缓存（Dexie 快照 + 待同步队列）与云端 MySQL 仓储；连接池空闲回收 600 秒，只读操作有限重试、写操作不自动重试 |
| 工程化 | pnpm workspace、oxlint、oxfmt、Vitest、lefthook（pre-commit 格式与 lint，pre-push typecheck）、Docker 开发容器 |

## 快速开始

### 环境要求

- Node.js >= 20.19（见 `.nvmrc`）
- pnpm >= 12
- 一个 MySQL 兼容数据库（当前使用 TiDB Cloud）

### 本地开发

```bash
cp .env.example .env    # 填入数据库连接、AI_CONFIG_SECRET 与 JWT_SECRET（至少 32 位随机字符串）
pnpm install
pnpm dev                # Web: http://localhost:5173 · API: http://localhost:3000
```

可选：写入预置的测试账号与 6 个题库（共 300 道题）。

```bash
pnpm --filter @cramflow/server seed             # 预演校验并回滚
pnpm --filter @cramflow/server seed -- --apply  # 实际写入，并输出测试账号密码
```

### Docker 开发容器

```bash
pnpm dev:docker   # Web: http://localhost:17352 · API: http://localhost:18678
```

容器会监听 lockfile 变化自动重新安装依赖并构建共享包，适合在 OrbStack / Docker Desktop 下隔离本地环境。

### 生产构建

```bash
pnpm build:prod
PORT=3000 NODE_ENV=production node apps/server/dist/serve.js
```

产物包含 `apps/server/dist/serve.js` 与托管用的 `web-dist/`，单个 Hono 进程即可同时提供页面与 API。

### 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 并行启动 Web、Server 与 shared watch |
| `pnpm build:prod` | 构建前后端并拷贝前端产物到 server |
| `pnpm test` | 运行全部 Vitest 测试 |
| `pnpm typecheck` | 全仓库 TypeScript 类型检查 |
| `pnpm lint` / `pnpm format` | oxlint 检查 / oxfmt 格式化 |

## 项目结构

```text
CramFlow/
├── apps/
│   ├── web/                 # React 前端：页面、组件、本地缓存与即时计算
│   │   ├── public/          # 图标与超星导出油猴脚本 chaoxing.user.js
│   │   └── src/
│   │       ├── features/    # 按功能划分：banks / plan / practice / assistant 等
│   │       ├── components/  # 通用 UI 组件
│   │       ├── lib/         # RuntimeAdapter、查询、本地数据库与同步队列
│   │       └── model/       # Zustand 状态与规划模型
│   └── server/              # Hono 后端：路由、服务、MySQL 仓储与 AI 代理
│       └── src/{routes,services,repositories,libs}
├── packages/
│   └── shared/              # 数据契约、FSRS、文本相似度与导入解析
├── docs/                    # 设计文档、实验记录与配图
├── compose.yaml             # Docker 开发容器
└── lefthook.yml             # Git hooks
```

依赖方向固定为 `web` / `server` → `shared`，`shared` 不引入 React、DOM、Node API 或数据库驱动，保证领域逻辑可原样复用于 Tauri。

## 质量保障

- **测试**：Vitest 覆盖前端练习会话、规划模型、导入与相似度、同步队列，以及后端路由、FSRS 预测、练习与工作区服务。
- **规范**：oxlint + oxfmt 统一代码风格；lefthook 在提交前检查格式与 lint，推送前执行全仓库类型检查。
- **性能实验**：所有性能决策基于实测数据，记录保存在 [docs/experiments](./docs/experiments)。例如连接池空闲回收从 60 秒调到 600 秒并聚合首页接口后，空闲恢复场景下从登录到首页加载的总耗时中位数由 1,749 ms 降至 485 ms（-72.3%）。
- **端到端验收**：覆盖总览、导入、题库、易混、错题、规划、今日练习、AI 助手与设置的完整浏览器流程测试。

## 路线图

- [x] Web 版完整功能与单端口生产部署
- [x] 本地优先缓存与待同步队列
- [x] 超星学习通导出油猴脚本
- [ ] `TauriIpcAdapter` 与本地 SQLite 仓储，支持离线刷题与本地估分
- [ ] 桌面端考前提醒、全局呼出快捷键与本地讲义直读

## 文档

- [01 - 赛事背景与参赛执行清单](./docs/01-competition.md)：大赛赛制、评分权重、合规基线与提交核查清单。
- [02 - 需求分析与现状痛点](./docs/02-requirements-analysis.md)：短期备考场景、学校日常作业平台短板、低效刷题现状及核心需求推导。
- [03 - 用户能力与核心机制设计](./docs/03-product-capabilities.md)：五大核心能力与对应产品机制。
- [04 - 前后端分离与 Tauri 演进架构](./docs/04-architecture.md)：技术选型、`RuntimeAdapter` 抽象层、数据模型、API 边界与开源库选型。
- [05 - 数据源设计与分层解耦](./docs/05-data-source.md)：MySQL 数据源落地方式与仓储解耦设计。
- [开发手记](https://forum.trae.cn/t/topic/615963)：TRAE 实践过程、完整开发步骤与踩坑记录。

## 许可

基于 [MIT License](./LICENSE) 开源。
