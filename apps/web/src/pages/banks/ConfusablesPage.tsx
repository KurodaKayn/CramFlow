import { memo, useMemo, useState } from "react";
import { Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useParams } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { type PracticeData, useOpenPractice } from "@/features/practice";
import { api } from "@/lib/api";
import { useAppStore } from "@/model/store";
import type { Question } from "@/model/mock-data";
import { diffChars } from "diff";
import { confusablePairs, resolveOptionPlaceholders } from "@cramflow/shared";

const Diff = memo(function Diff({ a, b }: { a: string; b: string }) {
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
});
export function ConfusablesPage() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const questions = useAppStore((s) => s.questions);
  const groups = useMemo(
    () => confusablePairs(questions.filter((q) => q.bankId === bankId)),
    [questions, bankId],
  );
  const open = useOpenPractice("confusables");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start(group: Question[]) {
    setBusy(true);
    setError("");
    try {
      await open(
        await api<PracticeData>("/practice", "POST", {
          bankId,
          ids: group.map((q) => q.id),
          offset: -new Date().getTimezoneOffset(),
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="text-sm">
      <p className="text-muted-foreground py-3">
        {groups.length
          ? t("banks.confusables.groups", { n: groups.length })
          : t("banks.confusables.empty")}
      </p>
      {error && <p role="alert">{error}</p>}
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
              <summary className="cursor-pointer">
                {t("banks.confusables.summary")}
              </summary>
              {group.map((q, i) => (
                <p key={q.id} className="mt-3">
                  {i + 1}.{" "}
                  <Diff
                    a={q.answer.join(t("banks.confusables.answerSeparator"))}
                    b={group[1 - i].answer.join(
                      t("banks.confusables.answerSeparator"),
                    )}
                  />{" "}
                  · {resolveOptionPlaceholders(q.explanation)}
                </p>
              ))}
            </details>
            <Button disabled={busy} onClick={() => start(group)}>
              <Play />
              {t("banks.confusables.compare")}
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}
