import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  ListFilter,
  Play,
  Settings2,
  Target,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BankMark, PageHeader } from "@/components/shared";
import { PracticeSession } from "@/features/practice";
import { useAppStore } from "@/model/store";

const questionIds = [
  "q-tcp-2",
  "q-os-1",
  "q-js-1",
  "q-tcp-1",
  "q-http-1",
  "q-react-1",
];

export function TodayPage() {
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const allQuestions = useAppStore((state) => state.questions);
  const [started, setStarted] = useState(false);
  const [highOnly, setHighOnly] = useState(false);
  const [notice, setNotice] = useState("");
  const questions = useMemo(() => {
    const queue = questionIds
      .map((id) => allQuestions.find((question) => question.id === id))
      .filter((question) => question !== undefined);
    return highOnly
      ? queue.filter(
          (question) =>
            question.status === "高危" || question.status === "临界",
        )
      : queue;
  }, [allQuestions, highOnly]);

  if (started) {
    return (
      <PracticeSession
        questions={questions}
        title={highOnly ? "今日高优先级练习" : "今日推荐练习"}
        subtitle={`今日精选 · ${questions.length} 道题 · 覆盖 3 个复习项目`}
        onExit={() => {
          setStarted(false);
          setNotice("本次练习进度已保存到本地演示会话");
        }}
      />
    );
  }

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Today · 12 月 11 日"
        title="今日练习"
        description="今天的题目和顺序已经安排好，直接开始即可。"
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/plan")}>
              <CalendarDays />
              查看复习规划
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/settings")}
              aria-label="练习设置"
            >
              <Settings2 />
            </Button>
          </>
        }
      />
      {notice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-xs text-primary">
          <CheckCircle2 className="size-4" />
          {notice}
          <button
            type="button"
            className="ml-auto"
            onClick={() => setNotice("")}
          >
            关闭
          </button>
        </div>
      )}

      <Card className="border-0 bg-[#eee8db]">
        <CardContent className="relative grid items-center gap-8 p-6 md:p-8 lg:grid-cols-[1fr_auto]">
          <div>
            <Badge className="bg-white/45 text-muted-foreground">
              <CheckCircle2 className="mr-1" />
              今日推荐已生成
            </Badge>
            <h2 className="mt-5 font-heading text-3xl font-medium tracking-[-0.04em]">
              还剩 21 题，
              <br className="sm:hidden" />
              今天就能再进一步。
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
              优先处理 5 道高危遗忘题，再巩固 TCP
              与进程管理的易混知识点。预计用时 32 分钟。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                size="lg"
                className="px-5"
                onClick={() => {
                  setHighOnly(false);
                  setStarted(true);
                }}
              >
                <Play />
                开始今日练习
                <ArrowRight />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-[#d8cfbc] bg-transparent hover:bg-white/35"
                onClick={() => {
                  setHighOnly(true);
                  setStarted(true);
                }}
              >
                <ListFilter />
                仅练高优先级
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-5 lg:min-w-[340px] lg:grid-cols-1 lg:gap-4">
            <div className="flex items-center gap-3">
              <span className="hidden text-muted-foreground sm:block">
                <ListFilter className="size-4" />
              </span>
              <div>
                <div className="text-lg font-semibold">
                  21{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    题
                  </span>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  待完成任务
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-muted-foreground sm:block">
                <Clock3 className="size-4" />
              </span>
              <div>
                <div className="text-lg font-semibold">
                  32{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    分钟
                  </span>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  预计专注时长
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-muted-foreground sm:block">
                <Target className="size-4" />
              </span>
              <div>
                <div className="text-lg font-semibold">
                  +4.4{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    分
                  </span>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  完成后预期收益
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <Card className="border-0 bg-transparent">
          <CardContent className="p-5 md:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">今日任务队列</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  按提分收益从高到低排列
                </p>
              </div>
              <Badge variant="secondary">15 / 36 已完成</Badge>
            </div>
            <div className="space-y-3">
              {[
                {
                  bank: banks[0],
                  title: "TCP 连接与释放",
                  kind: "优先巩固",
                  remaining: 7,
                  reason: "现在复习更划算，预计可提升 3.2 分",
                  risk: "高优先级",
                },
                {
                  bank: banks[1],
                  title: "进程与内存高危错题",
                  kind: "错题巩固",
                  remaining: 8,
                  reason: "连续答对 2 次后可移出错题本",
                  risk: "高危集中",
                },
                {
                  bank: banks[2],
                  title: "事件循环与 Hooks",
                  kind: "易混辨析",
                  remaining: 6,
                  reason: "3 组相似题需要放在一起辨析",
                  risk: "预计 +1.1 分",
                },
              ]
                .filter((item) => item.bank)
                .map((item, index) => (
                  <button
                    type="button"
                    key={item.title}
                    onClick={() => {
                      setHighOnly(index === 1);
                      setStarted(true);
                    }}
                    className="group w-full border-b px-1 py-5 text-left transition-colors last:border-b-0 hover:bg-muted/30"
                  >
                    <div className="flex items-start gap-4">
                      <BankMark name={item.bank.name} color={item.bank.color} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">
                            {item.title}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.kind}
                          </Badge>
                        </div>
                        <div className="mt-1.5 text-xs text-muted-foreground">
                          {item.bank.name} · {item.remaining} 道待完成 · 约{" "}
                          {item.remaining * 2} 分钟
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-primary">
                          <Target className="size-3.5" />
                          {item.reason}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-3">
                        <span
                          className={`text-[10px] ${index === 1 ? "text-[#c76747]" : "text-primary"}`}
                        >
                          {item.risk}
                        </span>
                        <span className="flex size-7 items-center justify-center text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground">
                          <ChevronRight className="size-4" />
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="border-0 bg-transparent">
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">完成今天后</h2>
              </div>
              <p className="mt-3 text-xs leading-6 text-muted-foreground">
                你只需要专心作答，剩下的整理和安排会自动完成。
              </p>
              <div className="mt-4 space-y-3">
                {[
                  "更新今日进度与项目掌握情况",
                  "把答错的内容收进错题本",
                  "自动安排下一次合适的复习时间",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 border-b py-3 text-xs last:border-b-0"
                  >
                    <CheckCircle2 className="size-4 shrink-0 text-primary" />
                    {item}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 bg-[#f0eadc]">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#a56b28]">
                <CircleAlert className="size-4" />
                一个小建议
              </div>
              <p className="mt-2 text-xs leading-6 text-[#8a6a42] dark:text-[#d6b585]">
                先完成操作系统的高危错题，再做新题。短期冲刺时，修补已知漏洞通常比扩大覆盖面更划算。
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
