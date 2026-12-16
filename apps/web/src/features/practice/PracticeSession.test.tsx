import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { PracticeSession, type PracticeData } from "./PracticeSession";

vi.mock("@/lib/api", () => ({ api: vi.fn() }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/model/store", () => ({ useAppStore: () => false }));

function render(results: PracticeData["results"]) {
  const session: PracticeData = {
    id: "session",
    bankId: "bank",
    cursor: 0,
    results,
    questions: [
      {
        id: "q",
        bankId: "bank",
        type: "single",
        stem: "题干",
        options: ["甲", "乙"],
        answer: ["乙"],
        explanation: "解析内容",
        tags: [],
        mastery: 0,
        status: "unseen",
        wrongCount: 0,
        correctStreak: 0,
        difficulty: "medium",
      },
    ],
  };
  return renderToStaticMarkup(
    <PracticeSession
      questions={session.questions}
      title="练习"
      initialSession={session}
      onExit={() => {}}
    />,
  );
}

test("提交前隐藏解析，提交后保留错选和正确答案标记", () => {
  const before = render({});
  expect(before).not.toContain("解析内容");
  expect(before.match(/aria-pressed="false"/g)).toHaveLength(2);
  const after = render({
    q: { answer: ["甲"], correct: false, blanks: [], rating: 1 },
  });
  expect(after).toContain('aria-pressed="true"');
  expect(after).toContain('aria-label="practice.needsWork"');
  expect(after).toContain('aria-label="practice.correct"');
  expect(after).toContain("解析内容");
});
