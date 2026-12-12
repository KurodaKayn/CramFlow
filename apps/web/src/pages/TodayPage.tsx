import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, Play } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BankMark, PageHeader } from "@/components/shared";
import { PracticeSession } from "@/features/practice";
import { useAppStore } from "@/model/store";
import { api } from "@/lib/api";
import type { Question } from "@/model/mock-data";

type DailyPlan = {
  day: string;
  queue: { id: string; bankId: string; isNew: boolean; gain: number }[];
  completed: number;
  projects: { id: string; remaining: number; completed: number }[];
};

export function TodayPage() {
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const [plan, setPlan] = useState<DailyPlan>();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [active, setActive] = useState<Question[] | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const [next, items] = await Promise.all([
          api<DailyPlan>("/today"),
          api<Question[]>("/questions"),
        ]);
        if (!live) return;
        setPlan(next);
        setQuestions(items);
        setError("");
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : "加载失败");
      }
    }
    void load();
    return () => {
      live = false;
    };
  }, [revision]);
  const queue =
    plan?.queue.flatMap((entry) => {
      const question = questions.find((q) => q.id === entry.id);
      return question ? [question] : [];
    }) ?? [];
  if (active)
    return (
      <PracticeSession
        daily
        questions={active}
        title="今日推荐练习"
        subtitle={`${active.length} 道题 · ${new Set(active.map((q) => q.bankId)).size} 个项目`}
        onExit={() => {
          setActive(null);
          setPlan(undefined);
          setRevision((value) => value + 1);
          void useAppStore.getState().loadProjects();
        }}
      />
    );
  return (
    <div className="page-enter">
      <PageHeader
        eyebrow={`Today · ${plan?.day ?? ""} UTC`}
        title="今日练习"
        description="按目标时刻的复习收益优先安排已学题，并保留每日新题配额。"
        actions={
          <Button variant="outline" onClick={() => navigate("/plan")}>
            <CalendarDays />
            复习目标
          </Button>
        }
      />
      {error && (
        <div role="alert" className="mb-5 text-sm text-destructive">
          {error}
          <Button
            variant="ghost"
            onClick={() => setRevision((value) => value + 1)}
          >
            重试
          </Button>
        </div>
      )}
      <Card className="border-0 bg-[#eee8db]">
        <CardContent className="p-6 md:p-8">
          <p className="text-xs text-muted-foreground">
            {plan
              ? `今日已完成 ${plan.completed} 道不同题目`
              : "正在生成今日任务…"}
          </p>
          <h2 className="mt-5 font-heading text-3xl font-medium tracking-[-0.04em]">
            {!plan && "准备你的练习队列"}
            {plan &&
              queue.length > 0 &&
              `还剩 ${queue.length} 题，继续向目标靠近。`}
            {plan && queue.length === 0 && "今日暂无待练任务"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            每日最多 20 道复习题、10
            道新题；当天已答题目不再推荐。未设置考期时，以 7
            天后的保留率作为排序目标。
          </p>
          <div className="mt-6 flex gap-3">
            <Button
              size="lg"
              disabled={!queue.length}
              onClick={() => setActive(queue)}
            >
              <Play />
              开始今日练习
              <ArrowRight />
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={!plan?.queue.some((q) => !q.isNew)}
              onClick={() =>
                setActive(
                  queue.filter((q) =>
                    plan?.queue.some(
                      (entry) => entry.id === q.id && !entry.isNew,
                    ),
                  ),
                )
              }
            >
              仅复习已学题
            </Button>
          </div>
        </CardContent>
      </Card>
      <div className="mt-6 space-y-3">
        <h2 className="text-sm font-semibold">项目进度</h2>
        {plan?.projects.map((project) => {
          const bank = banks.find((b) => b.id === project.id);
          if (!bank) return null;
          return (
            <Card key={project.id}>
              <CardContent className="flex items-center gap-4 p-5">
                <BankMark name={bank.name} color={bank.color} />
                <div className="flex-1">
                  <h3 className="text-sm font-semibold">{bank.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    今日已答 {project.completed} 题 · 待练 {project.remaining}{" "}
                    题
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={!project.remaining}
                  onClick={() =>
                    setActive(queue.filter((q) => q.bankId === project.id))
                  }
                >
                  练习此项目
                </Button>
              </CardContent>
            </Card>
          );
        })}
        {plan && !plan.projects.length && (
          <p className="text-sm text-muted-foreground">
            先创建项目并导入题目，即可生成今日任务。
          </p>
        )}
      </div>
    </div>
  );
}
