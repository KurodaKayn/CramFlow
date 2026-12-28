import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  questionIdentity,
  questionSchema,
  type QuestionInput,
} from "@cramflow/shared";
import type {
  PracticeRepository,
  QuestionRepository,
  WorkspaceRepository,
} from "../repositories/interfaces";
import {
  GUEST_EMAIL_SUFFIX,
  hashPassword,
  issueSessionToken,
} from "./workspace";

type BankTopic = {
  name: string;
  description: string;
  color: string;
  icon: string;
  questionCount: number;
  prompt: (x: number) => string;
  value: (x: number) => number;
  method: (x: number) => string;
};

export const TEST_BANK_TOPICS: BankTopic[] = [
  {
    name: "进制转换",
    description: "二进制数的位权与十进制转换",
    color: "#9a7448",
    icon: "binary",
    questionCount: 5,
    prompt: (x) => `二进制数 ${x.toString(2)} 的十进制值`,
    value: (x) => x,
    method: () => "从右到左将每一位乘以对应的 2 的幂再相加",
  },
  {
    name: "数据结构",
    description: "完全二叉树与满二叉树的节点数量",
    color: "#566baa",
    icon: "network",
    questionCount: 10,
    prompt: (x) =>
      `有 ${x} 个叶节点、每个非叶节点均有两个孩子的二叉树的节点总数`,
    value: (x) => 2 * x - 1,
    method: (x) => `非叶节点数比叶节点数少 1，总数为 2 × ${x} − 1`,
  },
  {
    name: "等差数列",
    description: "根据首项、公差求通项",
    color: "#986092",
    icon: "sigma",
    questionCount: 20,
    prompt: (x) => `首项为 5、公差为 3 的等差数列的第 ${x} 项`,
    value: (x) => 3 * x + 2,
    method: (x) => `通项公式代入得 5 + (${x} − 1) × 3`,
  },
  {
    name: "平面几何",
    description: "矩形的边长与面积",
    color: "#b15e47",
    icon: "shapes",
    questionCount: 30,
    prompt: (x) => `长为 ${x}、宽为 3 的矩形的面积`,
    value: (x) => 3 * x,
    method: (x) => `面积等于长乘宽，即 ${x} × 3`,
  },
  {
    name: "排列组合",
    description: "无序选取与握手问题",
    color: "#655f94",
    icon: "calculator",
    questionCount: 40,
    prompt: (x) => `${x} 人每两人握手一次的握手总次数`,
    value: (x) => (x * (x - 1)) / 2,
    method: (x) => `每人握手后去除重复计数，即 ${x} × ${x - 1} ÷ 2`,
  },
  {
    name: "计算机组成",
    description: "存储容量与字节换算",
    color: "#52647a",
    icon: "cpu",
    questionCount: 50,
    prompt: (x) => `${x} KiB 对应的字节数`,
    value: (x) => x * 1024,
    method: (x) => `每 KiB 有 1024 字节，因此计算 ${x} × 1024`,
  },
];

const types = ["single", "multiple", "truefalse", "blank", "essay"] as const;
const letters = ["A", "B", "C", "D"] as const;
const difficulties = ["easy", "medium", "hard"] as const;

function buildQuestion(
  bankId: string,
  topic: BankTopic,
  n: number,
): QuestionInput {
  const x = n + 3;
  const kind = n % 5;
  const pos = n % 4;
  const prompt = topic.prompt(x);
  const value = topic.value(x);
  const method = topic.method(x);
  const explanation = `${method}，结果为 ${value}。`;

  let stem = `求${prompt}，写出计算过程。`;
  let options: string[] = [];
  let answer: string[] = [`${method}，结果为 ${value}。`];
  if (kind === 0) {
    stem = `${prompt}是多少？`;
    options = [
      value - pos,
      value - pos + 1,
      value - pos + 2,
      value - pos + 3,
    ].map(String);
    answer = [letters[pos]];
  } else if (kind === 1) {
    stem = `哪些算式的值等于${prompt}？`;
    options = [
      `${value - 2} + ${2 + (pos % 2)}`,
      `${value + 3} − ${2 + (pos % 2)}`,
      `${value - 4} + ${4 + Math.floor(pos / 2)}`,
      `${value + 5} − ${4 + Math.floor(pos / 2)}`,
    ];
    answer = [pos % 2 === 0 ? "A" : "B", pos < 2 ? "C" : "D"];
  } else if (kind === 2) {
    stem = `${prompt}为 ${value + (x % 2)}。`;
    options = ["T", "F"];
    answer = [x % 2 === 0 ? "T" : "F"];
  } else if (kind === 3) {
    stem = `${prompt}为 ____。`;
    answer = [String(value)];
  }

  return questionSchema.parse({
    type: types[kind],
    stem,
    options,
    answer,
    explanation,
    tags: [topic.name],
    difficulty: difficulties[x % 3],
  });
}

export function buildBankQuestions(bankId: string, topic: BankTopic) {
  return Array.from({ length: topic.questionCount }, (_, index) => {
    const id = randomUUID();
    const q = buildQuestion(bankId, topic, index + 1);
    return {
      id,
      bankId,
      fingerprint: createHash("sha256")
        .update(questionIdentity(q))
        .digest("hex"),
      data: {
        ...q,
        id,
        bankId,
        mastery: 0,
        status: "unseen",
        wrongCount: 0,
        correctStreak: 0,
      },
    };
  });
}

export function buildTestProjects(now = new Date()) {
  return TEST_BANK_TOPICS.map((topic, index) => {
    const k = index + 1;
    const joined = k <= 2;
    const daysLeft = k * 14;
    return {
      id: randomUUID(),
      name: topic.name,
      description: topic.description,
      color: topic.color,
      icon: topic.icon,
      code: "PROJECT",
      examDate: joined
        ? new Date(now.getTime() + daysLeft * 86400000)
            .toISOString()
            .slice(0, 10)
        : "",
      planId: joined ? randomUUID() : null,
      daysLeft: joined ? daysLeft : 0,
      targetScore: 85,
      predictedScore: 0,
      accuracy: 0,
      questionCount: topic.questionCount,
      mastered: 0,
      highRisk: 0,
      todayTotal: 0,
      todayDone: 0,
      dailyMinutes: 15,
      lastStudy: "",
    };
  });
}

export function testAccountService(
  workspace: WorkspaceRepository,
  questions: QuestionRepository,
  practice: PracticeRepository,
) {
  const remove = async (userId: string) => {
    await Promise.all([
      questions.removeUser(userId),
      practice.removeUser(userId),
      workspace.deleteAccount(userId),
    ]);
  };
  return {
    remove,
    async create() {
      const id = randomUUID();
      const email = `guest-${randomUUID()}${GUEST_EMAIL_SUFFIX}`;
      const name = "测试账号";
      await workspace.createUser(
        id,
        email,
        name,
        await hashPassword(randomBytes(24).toString("base64url")),
      );
      try {
        const projects = buildTestProjects();
        await workspace.createProjects(id, projects);
        const items = projects.flatMap((project, index) =>
          buildBankQuestions(project.id, TEST_BANK_TOPICS[index]),
        );
        await questions.insertMany(id, items);
      } catch (error) {
        await remove(id).catch(() => {});
        throw error;
      }
      return {
        token: await issueSessionToken({ id, email, name, guest: true }),
        user: { id, email, name },
      };
    },
  };
}
