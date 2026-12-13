import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PracticeSession } from "@/features/practice";
import { useAppStore } from "@/model/store";
import type { Question } from "@/model/mock-data";
function pairs(items: Question[]) {
  const index = new Map<string, Question[]>();
  const result = [];
  for (const q of items) {
    const chars = Array.from(
      q.stem.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
    );
    const keys = new Set(chars.slice(1).map((c, i) => chars[i] + c));
    for (const tag of q.tags) keys.add("#" + tag);
    const scores = new Map<Question, number>();
    for (const key of keys) {
      const list = index.get(key) ?? [];
      for (const p of list)
        scores.set(p, (scores.get(p) ?? 0) + (key.startsWith("#") ? 4 : 1));
      list.push(q);
      if (list.length > 30) list.shift();
      index.set(key, list);
    }
    const best = Array.from(scores).sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= 3) result.push([best[0], q]);
  }
  return result;
}
function Diff({ a, b }: { a: string; b: string }) {
  const x = Array.from(a),
    y = Array.from(b);
  let i = 0,
    j = 0;
  while (i < x.length && x[i] === y[i]) i++;
  while (j < Math.min(x.length, y.length) - i && x.at(-1 - j) === y.at(-1 - j))
    j++;
  return (
    <>
      {x.slice(0, i)}
      <mark className="bg-amber-300/30 text-inherit">
        {x.slice(i, x.length - j)}
      </mark>
      {x.slice(x.length - j)}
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
                    {String.fromCharCode(65 + n)}. {opt}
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
