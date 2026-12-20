import { test } from "node:test";
import assert from "node:assert/strict";
import {
  remapOptionPlaceholders,
  resolveOptionPlaceholders,
} from "@cramflow/shared";

test("选项乱序后重映射解析中的占位符，展示时解析为字母", () => {
  // 新位置 -> 原下标：A 保持 A，B 移到 C，C 移到 B，D 保持 D
  const order = [0, 2, 1, 3];
  assert.equal(
    remapOptionPlaceholders("三层二叉树最多有7个结点，因此选 {{B}}。", order),
    "三层二叉树最多有7个结点，因此选 {{C}}。",
  );
  assert.equal(
    resolveOptionPlaceholders(remapOptionPlaceholders("因此选 {{B}}。", order)),
    "因此选 C。",
  );
  assert.equal(resolveOptionPlaceholders("正确答案：{{B}}"), "正确答案：B");
  assert.equal(
    remapOptionPlaceholders("设 A 为根结点，B 为左子树", order),
    "设 A 为根结点，B 为左子树",
  );
});
