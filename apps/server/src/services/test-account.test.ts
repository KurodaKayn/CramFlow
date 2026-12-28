import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TEST_BANK_TOPICS,
  buildBankQuestions,
  buildTestProjects,
} from "./test-account";

test("测试账号的题库题量互不相同且题目通过校验", () => {
  const counts = TEST_BANK_TOPICS.map((topic) => topic.questionCount);
  assert.equal(new Set(counts).size, counts.length);
  const projects = buildTestProjects(new Date("2026-12-28T00:00:00Z"));
  assert.equal(projects.length, TEST_BANK_TOPICS.length);
  for (const [index, project] of projects.entries()) {
    const items = buildBankQuestions(project.id, TEST_BANK_TOPICS[index]);
    assert.equal(items.length, TEST_BANK_TOPICS[index].questionCount);
    assert.equal(
      new Set(items.map((item) => item.fingerprint)).size,
      items.length,
    );
    for (const item of items) {
      assert.equal(item.bankId, project.id);
      assert.equal(item.data.bankId, project.id);
      assert.equal(item.data.id, item.id);
    }
  }
  assert.equal(projects[0].examDate, "2027-01-11");
  assert.ok(projects[0].planId && projects[1].planId);
  assert.equal(projects[2].examDate, "");
  assert.equal(projects[2].planId, null);
});
