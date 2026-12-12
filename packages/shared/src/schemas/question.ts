import { z } from "zod";

export const questionTypes = ["单选题", "多选题", "判断题", "填空题", "简答题"] as const;
export const questionSchema = z.object({
  type: z.enum(questionTypes),
  stem: z.string().trim().min(1).max(20000),
  options: z.array(z.string().trim().min(1).max(10000)).max(26).default([]),
  answer: z.array(z.string().trim().min(1).max(20000)).min(1).max(100),
  explanation: z.string().max(50000).default(""),
  tags: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  difficulty: z.enum(["简单", "中等", "困难"]).default("中等"),
}).superRefine((q, ctx) => {
  const issue = (message: string) => ctx.addIssue({ code: "custom", message });
  if (q.type === "单选题" || q.type === "多选题") {
    if (q.options.length < 2) issue("选择题至少需要两个选项");
    if (q.type === "单选题" && q.answer.length !== 1) issue("单选题只能有一个答案");
    if (q.type === "多选题" && q.answer.length < 2) issue("多选题至少有两个答案");
    if (q.answer.some((a) => !/^[A-Z]$/.test(a) || a.charCodeAt(0) - 65 >= q.options.length)) issue("答案必须为有效选项字母");
    if (new Set(q.answer).size !== q.answer.length) issue("答案不能重复");
  } else if (q.type === "判断题") {
    if (q.answer.length !== 1 || !["正确", "错误"].includes(q.answer[0])) issue("判断题答案为正确或错误");
    if (q.options.length && JSON.stringify(q.options) !== JSON.stringify(["正确", "错误"])) issue("判断题选项需为正确、错误");
  } else if (q.options.length) issue("填空与简答题不设置选项");
  if (q.type === "简答题" && q.answer.length !== 1) issue("简答题使用一个完整参考答案");
});
export type QuestionInput = z.infer<typeof questionSchema>;
export type QuestionType = QuestionInput["type"];
export function questionIdentity(q: QuestionInput) {
  return JSON.stringify([q.type, q.stem, q.options, q.type === "多选题" ? [...q.answer].sort() : q.answer]);
}
