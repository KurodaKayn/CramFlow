import { useState } from "react";
import { CalendarDays, Play } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BankMark, PageHeader } from "@/components/shared";
import { PracticeSession } from "@/features/practice";
import { useAppStore, usePlan } from "@/model/store";
import type { Question } from "@/model/mock-data";
export function TodayPage() {
  const navigate = useNavigate();
  const { banks, questions, dailyMinutes, loadProjects } = useAppStore();
  const [plan] = usePlan();
  const [active, start] = useState<Question[]>([]);
  const [error, setError] = useState("");
  const byId = new Map(questions.map((q) => [q.id, q]));
  const queue = plan.queue.map((q) => byId.get(q.id)!);
  async function refresh() {
    try {
      await loadProjects();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      start([]);
    }
  }
  if (active.length)
    return (
      <PracticeSession
        daily
        questions={active}
        title="今日推荐练习"
        subtitle={`${active.length} 道题`}
        onExit={refresh}
      />
    );
  return (
    <div className="page-enter">
      <PageHeader
        title="今日练习"
        description={`${plan.day} · 每日 ${dailyMinutes} 分钟 · 按考期记忆增益与目标差距排序`}
        actions={
          <Button variant="outline" onClick={() => navigate("/plan")}>
            <CalendarDays />
            复习规划
          </Button>
        }
      />
      {error ? (
        <Button onClick={refresh}>{error}，重试</Button>
      ) : (
        <>
          <section className="bg-muted p-6 rounded-lg">
            <p className="text-xs">
              已练 {plan.completed} 题 · 剩余约 {Math.ceil(queue.length * 1.5)}{" "}
              分钟
            </p>
            <h2 className="text-2xl my-4">
              {queue.length
                ? `待练 ${queue.length} 题，其中新题 ${plan.queue.filter((q) => q.isNew).length} 道`
                : "今日暂无待练任务"}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!queue.length} onClick={() => start(queue)}>
                <Play />
                开始今日练习
              </Button>
              <Button
                variant="outline"
                disabled={!plan.queue.some((q) => !q.isNew)}
                onClick={() =>
                  start(queue.filter((_, i) => !plan.queue[i].isNew))
                }
              >
                仅复习已学题
              </Button>
            </div>
          </section>
          {plan.projects.map((p) => {
            const b = banks.find((b) => b.id === p.id)!;
            return (
              <div
                key={p.id}
                className="flex items-center gap-4 border-b py-5 text-sm"
              >
                <BankMark name={b.name} color={b.color} />
                <div className="flex-1">
                  {b.name}
                  <p className="text-muted-foreground text-xs">
                    已练 {p.completed} · 待练 {p.remaining}
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={!p.remaining}
                  onClick={() => start(queue.filter((q) => q.bankId === p.id))}
                >
                  练习此项目
                </Button>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
