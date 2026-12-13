import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PracticeSession } from "@/features/practice";
import { useAppStore } from "@/model/store";
import type { Question } from "@/model/mock-data";
import { diffChars } from "diff";
function pairs(items: Question[]) {
  const index = new Map<string, Question[]>();
  const result = new Map<string, Question[]>();
  const features = items.map((q) => {
    const chars = Array.from(
      q.stem.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
    );
    const keys = new Set(chars.slice(1).map((c, i) => chars[i] + c));
    for (const key of keys) {
      const list = index.get(key) ?? [];
      list.push(q);
      index.set(key, list);
    }
    return { q, keys };
  });
  for (const { q, keys } of features) {
    const scores = new Map<Question, number>();
    for (const key of keys)
      for (const p of index.get(key) ?? [])
        if (p !== q) scores.set(p, (scores.get(p) ?? 0) + 1);
    const best = Array.from(scores)
      .filter(([, n]) => n >= 2)
      .map(([p, n]) => ({
        p,
        score: n + Number(q.tags.some((t) => p.tags.includes(t))),
      }))
      .sort((a, b) => b.score - a.score || a.p.id.localeCompare(b.p.id))[0];
    if (best && best.score >= 3)
      result.set([best.p.id, q.id].sort().join(":"), [best.p, q]);
  }
  return Array.from(result.values());
}
function Diff({ a, b }: { a: string; b: string }) {
  const changes = diffChars(b, a, { maxEditLength: 500 }) ?? [
    { value: a, added: true, removed: false },
  ];
  return (
    <>
      {changes
        .filter((c) => !c.removed)
        .map((c, i) =>
          c.added ? (
            <mark
              key={`${i}-${c.value}`}
              className="bg-amber-300/30 text-inherit"
            >
              {c.value}
            </mark>
          ) : (
            c.value
          ),
        )}
    </>
  );
}
export function ConfusablesPage() {
  const { bankId } = useParams();
  const { questions, loadProjects } = useAppStore();
  const groups = useMemo(
    () => pairs(questions.filter((q) => q.bankId === bankId)),
    [questions, bankId],
  );
  const [active, set] = useState<Question[]>([]);
  if (active.length && active[0].bankId === bankId)
    return (
      <PracticeSession
        questions={active}
        title="易混辨析"
        subtitle="对比练习"
        onExit={() => {
          set([]);
          void loadProjects();
        }}
      />
    );
  return (
    <section className="text-sm">
      <p className="text-muted-foreground py-3">
        {groups.length
          ? `${groups.length} 组候选`
          : "暂无共享标签或题干片段的题组"}
      </p>
      {groups.map((group) => (
        <article className="border-t py-5" key={group[1].id}>
          <div className="grid md:grid-cols-2 gap-5">
            {group.map((q, i) => (
              <div key={q.id} className="break-words leading-7">
                <Diff a={q.stem} b={group[1 - i].stem} />
                {q.options.map((opt, n) => (
                  <p className="text-muted-foreground" key={`${n}-${opt}`}>
                    {String.fromCharCode(65 + n)}.{" "}
                    <Diff a={opt} b={group[1 - i].options[n] ?? ""} />
                  </p>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-3">
            <details className="flex-1">
              <summary className="cursor-pointer">对照答案与解析</summary>
              {group.map((q, i) => (
                <p key={q.id} className="mt-3">
                  {i + 1}.{" "}
                  <Diff
                    a={q.answer.join("、")}
                    b={group[1 - i].answer.join("、")}
                  />{" "}
                  · {q.explanation}
                </p>
              ))}
            </details>
            <Button onClick={() => set(group)}>
              <Play />
              对比练习
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}
