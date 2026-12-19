/// <reference types="node" />
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { previewQuestions } from "@cramflow/shared";
import { parseHTML } from "linkedom";
import { expect, it, vi } from "vitest";

const source = readFileSync(
  new URL("../../../public/chaoxing.user.js", import.meta.url),
  "utf8",
);
function item(type: string, answer: string) {
  return `<div class="questionLi"><h3 class="mark_name">1. (${type}题)<span class="qtContent">题干${type}</span></h3>
  <ul class="mark_letter"><li>A. 甲</li><li>B. 乙</li></ul>
  <div class="mark_answer"><div class="mark_key">${answer}</div></div></div>`;
}
function run(html: string, pathname = "/mooc2/work/view", accept = true) {
  const { document, MutationObserver } = parseHTML(
    `<html><body>${html}</body></html>`,
  );
  const confirm = vi.fn(() => accept);
  const alert = vi.fn();
  const createObjectURL = vi.fn((_file: Blob) => "blob:test");
  runInNewContext(source, {
    document,
    location: { pathname },
    MutationObserver,
    Blob,
    URL: { createObjectURL },
    setTimeout: vi.fn(),
    confirm,
    alert,
  });
  const button = document.querySelector("button");
  button?.click();
  return { button, confirm, alert, file: createObjectURL.mock.calls[0]?.[0] };
}
const choice = item(
  "单选",
  '我的答案：<span class="stuAnswerContent">A</span>正确答案：<span class="rightAnswerContent">B</span>',
);
it("已公布答案优先，不提示", async () => {
  const result = run(
    choice,
    "/exam-ans/exam/test/reVersionPaperMarkContentNew",
  );
  expect(result.confirm).not.toHaveBeenCalled();
  expect(
    previewQuestions(await result.file.text(), "json")[0].question,
  ).toMatchObject({
    stem: "题干单选",
    options: ["甲", "乙"],
    answer: ["B"],
    tags: ["学习通"],
  });
});
it("混合公布与未公布题目，实际下载内容通过题库导入预览", async () => {
  const result = run(
    choice +
      item("多选", "我的答案：B、A 正确答案：未公布") +
      item("判断", "正确答案：错") +
      item("填空", "正确答案：(1)甲(2)乙") +
      item("简答", "我的答案：我的回答") +
      item("判断", "我的答案：未作答"),
    "/mooc-ans/mooc2/work/view",
  );
  expect(result.confirm).toHaveBeenCalledWith(
    expect.stringMatching(/2 道题.*题库详情.*调整正确答案[\s\S]*跳过 1/),
  );
  const rows = previewQuestions(await result.file.text(), "json");
  expect(rows.map((r) => r.question?.answer)).toEqual([
    ["B"],
    ["A", "B"],
    ["F"],
    ["甲", "乙"],
    ["我的回答"],
  ]);
  expect(rows.filter((r) => r.question?.tags.includes("待核对"))).toHaveLength(
    2,
  );
});
it.each(["答案暂未公布。", "该题不公布答案", "暂无"])(
  "未公布提示「%s」不作为简答题答案",
  async (status) => {
    const result = run(item("简答", `我的答案：本人作答 正确答案：${status}`));
    expect(
      previewQuestions(await result.file.text(), "json")[0].question,
    ).toMatchObject({ answer: ["本人作答"], tags: ["学习通", "待核对"] });
  },
);
it("取消后不下载，无法解析的公布答案不被本人答案覆盖", () => {
  expect(
    run(item("判断", "我的答案：对"), undefined, false).file,
  ).toBeUndefined();
  expect(run(item("单选", "我的答案：A 正确答案：Z")).alert).toHaveBeenCalled();
});
it("非回顾页或仍能作答的页面没有导出入口", () => {
  expect(run(choice, "/mooc2/work/do").button).toBeNull();
  expect(
    run(choice.replace("题干", '<input type="radio">题干')).button,
  ).toBeNull();
  expect(run(choice.replace("mark_answer", "answer")).button).toBeNull();
});
