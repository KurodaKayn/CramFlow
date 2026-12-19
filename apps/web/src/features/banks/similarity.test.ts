import { expect, it } from "vitest";
import { confusablePairs } from "@cramflow/shared";

it("忽略大小写和标点，双向匹配只返回一组", () => {
  const a = { id: "1", stem: "HTTP?", tags: [] };
  const b = { id: "2", stem: "http！", tags: [] };
  expect(confusablePairs([a, b])).toEqual([[a, b]]);
});

it("两个公共字对还需要共同标签，单字不配对", () => {
  const a = { id: "1", stem: "计算机", tags: ["基础"] };
  const b = { id: "2", stem: "计算机网络", tags: [] };
  expect(confusablePairs([a, b])).toEqual([]);
  expect(confusablePairs([a, { ...b, tags: a.tags }])).toHaveLength(1);
  expect(confusablePairs([a, { ...b, stem: "计" }])).toEqual([]);
});
