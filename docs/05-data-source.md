# 05 - 数据源设计与分层解耦

## 1. 现阶段为什么只做 MySQL 实现

这次比赛要求用 Web 形式交付，直接打开链接就能用，所以当前阶段后端只落地一套 **MySQL 兼容数据源**（实际连接 TiDB Cloud Starter 的 `Alibaba Cloud - Singapore` 实例），采用 **Drizzle ORM + `mysql2`** 作为数据库中间件把云端持久化先跑通。

只先写一套实现是为了赶在 15 天赛程内把核心功能做扎实，但不代表系统被绑死在 MySQL 上。

---

## 2. 核心设计目标：每一层彼此无感知

整个数据链路按职责拆成四层，每一层只认上一层定义的接口，不知道下一层具体用了什么中间件或数据库：

![CramFlow 数据源四层解耦架构](./assets/data-source-layers.svg)

具体约束如下：

1. **前端对数据库无感知**：前端只跟抽象的数据接口打交道，不知道后端背后是 MySQL、PostgreSQL 还是本地 SQLite；走本地演示模式时也可以直接落浏览器 `IndexedDB`。
2. **后端业务层对数据库和中间件无感知**：所有计算和业务逻辑（如算 `FSRS` 稳定性、排复习队列、算文本相似度）只依赖 `BankRepository`、`QuestionRepository`、`MemoryRepository` 这些标准 TypeScript 接口，严禁在 Service 里直接 `import mysql2` 或拼 MySQL 专属语法。
3. **数据源层对中间件可替换**：即便目前后端接了 Drizzle ORM（或其它连接池/Query Builder），也把它封装在 `repositories/mysql/` 目录内部，对外只返回统一的领域对象（如 `Question`、`MemoryState`），不把底层驱动的 `RowDataPacket` 或自增字段结构泄露到外面。

---

## 3. 核心仓储接口边界

后端业务层只依赖以下三组抽象契约，不关心底层存储方式：

| 仓储接口 | 负责范围 | 核心能力 |
| --- | --- | --- |
| `BankRepository` | 项目与题库管理 | 查询多项目列表、按 ID 获取题库、保存/更新题库与 `StudyPlan` 规划、删除项目（级联隔离清理） |
| `QuestionRepository` | 题目管理 | 按题库查询题目、批量导入与查重统计、删除单题 |
| `MemoryRepository` | 记忆与作答记录 | 读取题库下全部 `MemoryState`、批量更新记忆状态、追加 `QuestionRecord` 作答记录 |

---

## 4. 避免“历史包袱”的几条落地规范

为了保证以后切换数据库时不用大改代码，建表和写接口时从一开始就守住这几条简单规则：

- **主键用应用层生成的 UUID / NanoID**：不依赖数据库自增 ID，这样无论是在 MySQL、PostgreSQL、SQLite 还是浏览器 `IndexedDB` 里生成数据，ID 规则都一致。
- **时间戳统一用毫秒级整数（`bigint` / `number`）**：不依赖各家数据库行为不同的 `DATETIME` / `TIMESTAMP` 时区特性，省去跨库迁移时的格式转换问题。
- **复杂数组或选项直接存标准 JSON**：像 `options`、`tags`、`answer` 这类结构化小字段统一按 JSON 序列化/反序列化，不强依赖某个数据库特有的数组类型。
- **启动时通过依赖注入组装数据源**：在入口文件根据环境变量（如 `DB_DRIVER=mysql | postgres | sqlite`）实例化对应的 `Repository`，其余模块完全不动。

---

## 5. 未来切换其它数据源的成本

按这套边界拆好之后，后续扩展不需要重构业务：
- **切到 PostgreSQL**：在后端新增一份 `pg` Schema 与 `repositories/postgres/` 实现，改一下启动注入配置即可。
- **切到 SQLite / 迁移 Tauri 桌面端**：后端或 Rust 侧实现同结构的 SQLite 存储；前端把 `RuntimeAdapter` 从 HTTP 切到 Tauri IPC 或本地存储，上层页面和 `FSRS` 逻辑零改动。
- **纯本地离线运行**：前端 `RuntimeAdapter` 直接读写浏览器 `IndexedDB`，不连远程数据库也能跑完所有功能。
