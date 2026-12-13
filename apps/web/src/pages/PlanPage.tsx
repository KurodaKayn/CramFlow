import { useState } from "react";
import { CalendarDays, Target, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader, ProgressBar } from "@/components/shared";
import { useAppStore, usePlan } from "@/model/store";
import type { Bank } from "@/model/mock-data";

function ProjectGoal({ bank }: { bank: Bank }) {
  const updateBank = useAppStore((state) => state.updateBank);
  const [examDate, setExamDate] = useState(bank.examDate ?? "");
  const [targetScore, setTargetScore] = useState(String(bank.targetScore));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <Card className="border-0 ring-border/80">
      <CardContent className="p-5 md:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span
            className="size-3 rounded-full"
            style={{ background: bank.color }}
          />
          <h2 className="font-heading text-lg font-semibold">{bank.name}</h2>
          <span className="ml-auto text-xs text-muted-foreground">
            {bank.questionCount} 题
          </span>
        </div>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setNotice("");
            try {
              await updateBank(bank.id, {
                examDate,
                targetScore: Number(targetScore),
              });
              setNotice("考试目标已保存");
            } catch (error) {
              setNotice((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-xs">
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4" />
                考试日期（可选）
              </span>
              <Input
                type="date"
                value={examDate}
                onChange={(event) => setExamDate(event.target.value)}
              />
            </label>
            <label className="space-y-2 text-xs">
              <span className="flex items-center gap-2">
                <Target className="size-4" />
                目标分数
              </span>
              <Input
                type="number"
                min={1}
                max={100}
                step={1}
                required
                value={targetScore}
                onChange={(event) => setTargetScore(event.target.value)}
              />
            </label>
          </div>
          <div className="my-5">
            <div className="mb-2 flex justify-between text-xs text-muted-foreground">
              <span>
                {bank.examDate ? "考期等权预期得分" : "当前等权预期得分"}
              </span>
              <span>{bank.predictedScore} / 100</span>
            </div>
            <ProgressBar value={bank.predictedScore} color={bank.color} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-xs text-muted-foreground">
              {notice || "预测不是考试分数保证，未练题按零计。"}
            </p>
            <Button type="submit" disabled={busy}>
              {busy ? "保存中…" : "保存目标"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Week() {
  const { questions, banks, dailyMinutes, setDailyMinutes, moves, move } =
    useAppStore();
  const [span, setSpan] = useState(7);
  const days = usePlan(span + 1);
  const week = days.slice(0, 7);
  const stems = new Map(questions.map((q) => [q.id, q.stem]));
  return (
    <section className="mb-6 border-y py-5 text-xs">
      <div className="flex flex-wrap gap-4 items-center">
        <strong>未来七天</strong>
        <label>
          每日 {dailyMinutes} 分钟{" "}
          <input
            type="range"
            className="align-middle"
            min={15}
            max={120}
            step={5}
            value={dailyMinutes}
            onChange={(e) => setDailyMinutes(+e.target.value)}
          />
        </label>
        <Button variant="ghost" size="sm" onClick={() => move({})}>
          清除手动安排
        </Button>
      </div>
      <p className="my-3 text-muted-foreground">
        每题估算 90 秒，按评分「良好」模拟。手动指定首次练习日，超出预算顺延。
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 divide-x border-y">
        {week.map((d) => (
          <div
            className="min-w-0 p-2"
            key={d.day}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              if (stems.has(id)) move({ ...moves, [id]: d.day });
            }}
          >
            <strong>
              {d.day.slice(5)} · {d.queue.length} 题
            </strong>
            <div className="h-48 overflow-auto">
              {d.queue.map((q) => (
                <div
                  className="mt-2 cursor-grab bg-muted p-2"
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", q.id)
                  }
                  key={q.id}
                >
                  <p className="truncate" title={stems.get(q.id)}>
                    {stems.get(q.id)}
                  </p>
                  <select
                    aria-label="首次安排日期"
                    className="mt-1 w-full text-muted-foreground"
                    value={moves[q.id] ?? ""}
                    onChange={(e) => move({ ...moves, [q.id]: e.target.value })}
                  >
                    <option value="">自动</option>
                    {week.map((w) => (
                      <option key={w.day} value={w.day}>
                        {w.day.slice(5)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-4 flex-wrap items-center">
        <select
          aria-label="模拟天数"
          value={span}
          onChange={(e) => setSpan(+e.target.value)}
        >
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              模拟 {n} 天
            </option>
          ))}
        </select>
        {banks.map((b, i) => {
          const stop = days.find((d) => d.day === b.examDate) ?? days[span];
          return (
            <span key={b.id}>
              {b.name} · {stop.projects[i].targetDate}{" "}
              {stop.projects[i].targetDate === b.examDate ? "考期" : "目标时点"}
              预测 {stop.projects[i].score} 分
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-muted-foreground">
        目标时点为考日，未设或已过考期时取模拟结束后第七天。
      </p>
    </section>
  );
}
export function PlanPage() {
  const banks = useAppStore((state) => state.banks);
  const navigate = useNavigate();
  return (
    <div className="page-enter">
      <PageHeader
        title="复习规划"
        description="为每个项目设置考试目标，在今日学习中执行复习。未设置考期的项目也可以正常练习。"
        actions={
          <Button onClick={() => navigate("/today")}>
            进入今日学习
            <ArrowRight />
          </Button>
        }
      />
      {banks.length > 0 && <Week />}
      {banks.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center">
            <p className="mb-4 text-sm text-muted-foreground">
              还没有学习项目，先创建项目并导入题目。
            </p>
            <Button onClick={() => navigate("/banks")}>管理项目</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {banks.map((bank) => (
            <ProjectGoal key={bank.id} bank={bank} />
          ))}
        </div>
      )}
    </div>
  );
}
