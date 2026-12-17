export type QuestionType =
  | "single"
  | "multiple"
  | "truefalse"
  | "blank"
  | "essay";
export type MasteryStatus = "stable" | "borderline" | "high_risk" | "unseen";

export interface Bank {
  id: string;
  planId?: string | null;
  name: string;
  code: string;
  description: string;
  color: string;
  icon?: string;
  examDate: string;
  daysLeft: number;
  targetScore: number;
  predictedScore: number;
  accuracy: number;
  questionCount: number;
  mastered: number;
  highRisk: number;
  todayTotal: number;
  todayDone: number;
  dailyMinutes: number;
  lastStudy: string;
}

export interface Question {
  id: string;
  bankId: string;
  type: QuestionType;
  stem: string;
  options: string[];
  answer: string[];
  explanation: string;
  tags: string[];
  mastery: number;
  status: MasteryStatus;
  inMistakes?: boolean;
  wrongCount: number;
  correctStreak: number;
  difficulty: "easy" | "medium" | "hard";
}

export interface PlanTask {
  id: string;
  bankId: string;
  title: string;
  count: number;
  minutes: number;
  kind: "highYield" | "mistakeReview" | "newLearning" | "confusable";
  reason: string;
  done: boolean;
}

export interface PlanDay {
  id: string;
  date: string;
  weekday: string;
  day: number;
  month: number;
  total: number;
  completed: number;
  minutes: number;
  tasks: PlanTask[];
}

export const initialBanks: Bank[] = [
  {
    id: "network",
    name: "计算机网络",
    code: "CS·301",
    description: "期末重点：网络层、传输层与常用应用协议",
    color: "#9a7448",
    icon: "network",
    examDate: "12 月 25 日",
    daysLeft: 14,
    targetScore: 90,
    predictedScore: 86.4,
    accuracy: 82,
    questionCount: 328,
    mastered: 214,
    highRisk: 18,
    todayTotal: 16,
    todayDone: 9,
    dailyMinutes: 20,
    lastStudy: "今天 09:42",
  },
  {
    id: "os",
    name: "操作系统",
    code: "CS·302",
    description: "进程调度、内存管理、文件系统与 I/O",
    color: "#ad8050",
    icon: "cpu",
    examDate: "12 月 28 日",
    daysLeft: 17,
    targetScore: 85,
    predictedScore: 78.2,
    accuracy: 74,
    questionCount: 256,
    mastered: 142,
    highRisk: 31,
    todayTotal: 12,
    todayDone: 4,
    dailyMinutes: 15,
    lastStudy: "昨天 22:16",
  },
  {
    id: "frontend",
    name: "前端八股",
    code: "FE·DEV",
    description: "JavaScript、浏览器原理与 React 高频题",
    color: "#7c766b",
    icon: "code-2",
    examDate: "1 月 3 日",
    daysLeft: 23,
    targetScore: 88,
    predictedScore: 82.7,
    accuracy: 86,
    questionCount: 184,
    mastered: 139,
    highRisk: 9,
    todayTotal: 8,
    todayDone: 2,
    dailyMinutes: 10,
    lastStudy: "12 月 9 日",
  },
];

export const initialQuestions: Question[] = [
  {
    id: "q-tcp-1",
    bankId: "network",
    type: "single",
    stem: "TCP 三次握手过程中，第二次握手报文的标志位是什么？",
    options: ["SYN=1，ACK=0", "SYN=1，ACK=1", "SYN=0，ACK=1", "FIN=1，ACK=1"],
    answer: ["B"],
    explanation:
      "服务器收到客户端 SYN 后，返回 SYN+ACK 报文，表示同意连接并确认客户端的初始序列号。",
    tags: ["传输层", "TCP"],
    mastery: 68,
    status: "borderline",
    wrongCount: 2,
    correctStreak: 1,
    difficulty: "medium",
  },
  {
    id: "q-tcp-2",
    bankId: "network",
    type: "single",
    stem: "TCP 建立连接时，为什么客户端最后一个 ACK 不能省略？",
    options: [
      "用于协商窗口大小",
      "防止失效的连接请求突然传到服务器",
      "用于确认服务器 MAC 地址",
      "用于同步拥塞窗口",
    ],
    answer: ["B"],
    explanation:
      "最后一个 ACK 可以避免已失效的连接请求报文到达服务器，造成服务器错误地建立连接并一直等待。",
    tags: ["传输层", "TCP"],
    mastery: 42,
    status: "high_risk",
    wrongCount: 3,
    correctStreak: 0,
    difficulty: "hard",
  },
  {
    id: "q-http-1",
    bankId: "network",
    type: "multiple",
    stem: "下列关于 HTTP 与 HTTPS 的说法，正确的有哪些？",
    options: [
      "HTTPS 默认使用 443 端口",
      "HTTP 报文传输默认加密",
      "TLS 可提供身份认证",
      "HTTPS 完全不消耗额外计算资源",
    ],
    answer: ["A", "C"],
    explanation:
      "HTTPS 在 HTTP 与 TCP 之间加入 TLS，默认端口为 443，可提供加密、完整性与身份认证，但会带来一定计算开销。",
    tags: ["应用层", "HTTP"],
    mastery: 81,
    status: "stable",
    wrongCount: 1,
    correctStreak: 3,
    difficulty: "easy",
  },
  {
    id: "q-ip-1",
    bankId: "network",
    type: "blank",
    stem: "IPv4 地址长度为 ___ 位，IPv6 地址长度为 ___ 位。",
    options: [],
    answer: ["32", "128"],
    explanation: "IPv4 使用 32 位地址，IPv6 使用 128 位地址。",
    tags: ["网络层", "IP"],
    mastery: 56,
    status: "borderline",
    wrongCount: 2,
    correctStreak: 1,
    difficulty: "easy",
  },
  {
    id: "q-os-1",
    bankId: "os",
    type: "single",
    stem: "在进程状态转换中，运行态 → 阻塞态通常由什么引起？",
    options: [
      "时间片用完",
      "等待的 I/O 完成",
      "进程主动请求资源且暂时无法获得",
      "调度程序选中该进程",
    ],
    answer: ["C"],
    explanation:
      "运行中的进程因等待资源或事件而主动放弃 CPU，进入阻塞态；时间片用完通常转为就绪态。",
    tags: ["进程管理", "状态转换"],
    mastery: 48,
    status: "high_risk",
    wrongCount: 4,
    correctStreak: 0,
    difficulty: "medium",
  },
  {
    id: "q-os-2",
    bankId: "os",
    type: "truefalse",
    stem: "LRU 页面置换算法总是拥有最少的缺页次数，因此不存在 Belady 异常。",
    options: ["T", "F"],
    answer: ["B"],
    explanation:
      "LRU 属于栈式算法，不会出现 Belady 异常，但其最优性表述不成立；理论上最优的是 OPT 算法。",
    tags: ["内存管理", "页面置换"],
    mastery: 73,
    status: "borderline",
    wrongCount: 1,
    correctStreak: 2,
    difficulty: "medium",
  },
  {
    id: "q-os-3",
    bankId: "os",
    type: "single",
    stem: "下列哪种调度算法可能导致长作业长时间得不到执行？",
    options: ["先来先服务", "短作业优先", "时间片轮转", "高响应比优先"],
    answer: ["B"],
    explanation:
      "短作业优先会持续偏爱短作业，如果短作业不断到达，长作业可能发生饥饿。",
    tags: ["进程管理", "调度"],
    mastery: 88,
    status: "stable",
    wrongCount: 0,
    correctStreak: 4,
    difficulty: "easy",
  },
  {
    id: "q-js-1",
    bankId: "frontend",
    type: "single",
    stem: "关于 JavaScript 事件循环，下列哪一项会在当前宏任务结束后立即执行？",
    options: [
      "setTimeout 回调",
      "Promise.then 回调",
      "requestAnimationFrame 回调",
      "下一个网络请求",
    ],
    answer: ["B"],
    explanation:
      "Promise.then 属于微任务。当前宏任务执行完后，会先清空微任务队列，再进入渲染或下一个宏任务。",
    tags: ["JavaScript", "事件循环"],
    mastery: 61,
    status: "borderline",
    wrongCount: 2,
    correctStreak: 1,
    difficulty: "medium",
  },
  {
    id: "q-react-1",
    bankId: "frontend",
    type: "multiple",
    stem: "下列关于 React Hooks 依赖数组的说法，正确的有哪些？",
    options: [
      "空数组通常表示仅在挂载后执行",
      "依赖变化会触发 Effect 重新执行",
      "所有值都应无条件写入依赖",
      "清理函数只会在组件卸载时执行",
    ],
    answer: ["A", "B"],
    explanation:
      "Effect 会在依赖变化时先执行上一次的清理函数，再执行新的 Effect，因此清理并不只发生在卸载时。",
    tags: ["React", "Hooks"],
    mastery: 84,
    status: "stable",
    wrongCount: 0,
    correctStreak: 3,
    difficulty: "medium",
  },
  {
    id: "q-js-2",
    bankId: "frontend",
    type: "essay",
    stem: "简述浏览器从输入 URL 到页面渲染完成的主要过程。",
    options: [],
    answer: ["参考解析"],
    explanation:
      "可围绕 URL 解析、缓存、DNS、TCP/TLS、请求响应、HTML/CSS 解析、渲染树、布局、绘制与合成展开。",
    tags: ["浏览器", "综合"],
    mastery: 37,
    status: "high_risk",
    wrongCount: 3,
    correctStreak: 0,
    difficulty: "hard",
  },
];

export const initialPlanDays: PlanDay[] = [
  {
    id: "d9",
    date: "2026-12-09",
    weekday: "周三",
    day: 9,
    month: 12,
    total: 24,
    completed: 24,
    minutes: 38,
    tasks: [],
  },
  {
    id: "d10",
    date: "2026-12-10",
    weekday: "周四",
    day: 10,
    month: 12,
    total: 28,
    completed: 28,
    minutes: 42,
    tasks: [],
  },
  {
    id: "d11",
    date: "2026-12-11",
    weekday: "今天",
    day: 11,
    month: 12,
    total: 36,
    completed: 15,
    minutes: 45,
    tasks: [
      {
        id: "t1",
        bankId: "network",
        title: "TCP 连接与释放",
        count: 16,
        minutes: 20,
        kind: "highYield",
        reason: "近期重点，完成后预计提升 3.2 分",
        done: false,
      },
      {
        id: "t2",
        bankId: "os",
        title: "进程与内存高危错题",
        count: 12,
        minutes: 15,
        kind: "mistakeReview",
        reason: "31 道题进入高危遗忘区",
        done: false,
      },
      {
        id: "t3",
        bankId: "frontend",
        title: "事件循环与 Hooks",
        count: 8,
        minutes: 10,
        kind: "confusable",
        reason: "检测到 3 组近似易混题",
        done: true,
      },
    ],
  },
  {
    id: "d12",
    date: "2026-12-12",
    weekday: "周五",
    day: 12,
    month: 12,
    total: 32,
    completed: 0,
    minutes: 45,
    tasks: [],
  },
  {
    id: "d13",
    date: "2026-12-13",
    weekday: "周六",
    day: 13,
    month: 12,
    total: 40,
    completed: 0,
    minutes: 55,
    tasks: [],
  },
  {
    id: "d14",
    date: "2026-12-14",
    weekday: "周日",
    day: 14,
    month: 12,
    total: 26,
    completed: 0,
    minutes: 35,
    tasks: [],
  },
  {
    id: "d15",
    date: "2026-12-15",
    weekday: "周一",
    day: 15,
    month: 12,
    total: 30,
    completed: 0,
    minutes: 45,
    tasks: [],
  },
];

export const scoreTrend = [
  { date: "12/05", score: 71.2, completed: 70 },
  { date: "12/06", score: 73.8, completed: 74 },
  { date: "12/07", score: 74.5, completed: 76 },
  { date: "12/08", score: 77.1, completed: 79 },
  { date: "12/09", score: 78.9, completed: 82 },
  { date: "12/10", score: 81.2, completed: 84 },
  { date: "12/11", score: 82.4, completed: 86.8 },
];

export const activityTrend = [
  { date: "周六", questions: 32, minutes: 38 },
  { date: "周日", questions: 46, minutes: 52 },
  { date: "周一", questions: 28, minutes: 31 },
  { date: "周二", questions: 54, minutes: 63 },
  { date: "周三", questions: 40, minutes: 45 },
  { date: "周四", questions: 62, minutes: 68 },
  { date: "今天", questions: 36, minutes: 45 },
];

export const bankNames: Record<string, string> = {
  network: "计算机网络",
  os: "操作系统",
  frontend: "前端八股",
};
