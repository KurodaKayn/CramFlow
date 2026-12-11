import { useState } from "react";
import { ArrowRight, CheckCircle2, RotateCcw, Settings2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, ProgressBar } from "@/components/shared";
import { useAppStore } from "@/model/store";

export function MistakesPage() {
  const { bankId = "" } = useParams();
  const navigate = useNavigate();
  const questions = useAppStore((state) =>
    state.questions.filter((question) => question.bankId === bankId),
  );
  const updateQuestion = useAppStore((state) => state.updateQuestion);
  const threshold = useAppStore((state) => state.wrongThreshold);
  const setThreshold = useAppStore((state) => state.setWrongThreshold);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const mistakes = questions.filter(
    (question) =>
      question.wrongCount > 0 &&
      question.status !== "稳固" &&
      question.stem.includes(query),
  );

  return (
    <div>
      <PageHeader
        title="错题本"
        description={`连续答对 ${threshold} 次后自动移出错题本。当前页面中的进度可直接点击调整。`}
        actions={
          <Button
            onClick={() => navigate(`/banks/${bankId}/practice?mode=mistakes`)}
            disabled={mistakes.length === 0}
          >
            <RotateCcw />
            开始错题重刷
          </Button>
        }
      />
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-xs text-primary">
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
      <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card className="border-0 ring-border/80">
          <CardContent className="flex flex-wrap items-center gap-4 p-4">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索错题题干…"
              className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-xs outline-none focus:border-primary"
            />
            <span className="text-xs text-muted-foreground">
              共 <strong className="text-foreground">{mistakes.length}</strong>{" "}
              道待巩固明细题
            </span>
          </CardContent>
        </Card>
        <Card className="border-0 ring-border/80">
          <CardContent className="flex items-center gap-3 p-4">
            <Settings2 className="size-4 text-primary" />
            <span className="text-xs">移出阈值</span>
            <select
              value={threshold}
              onChange={(event) => {
                setThreshold(Number(event.target.value));
                setNotice("错题移出阈值已更新");
              }}
              className="ml-auto h-8 rounded-lg border bg-background px-2 text-xs"
            >
              <option value="1">连对 1 次</option>
              <option value="2">连对 2 次</option>
              <option value="3">连对 3 次</option>
              <option value="4">连对 4 次</option>
            </select>
          </CardContent>
        </Card>
      </div>
      <div className="space-y-3">
        {mistakes.map((question) => (
          <Card key={question.id} className="border-0 ring-border/80">
            <CardContent className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{question.type}</Badge>
                    <Badge
                      variant={
                        question.status === "高危" ? "destructive" : "outline"
                      }
                    >
                      {question.status}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      累计答错 {question.wrongCount} 次
                    </span>
                  </div>
                  <h2 className="mt-3 text-sm leading-6 font-medium">
                    {question.stem}
                  </h2>
                  <div className="mt-2 flex gap-2 text-[10px] text-muted-foreground">
                    {question.tags.join(" · ")}
                  </div>
                </div>
                <div className="w-full md:w-56">
                  <div className="mb-2 flex justify-between text-[11px]">
                    <span className="text-muted-foreground">连续答对进度</span>
                    <span>
                      {Math.min(question.correctStreak, threshold)} /{" "}
                      {threshold}
                    </span>
                  </div>
                  <ProgressBar
                    value={(question.correctStreak / threshold) * 100}
                  />
                  <div className="mt-4 flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        updateQuestion(question.id, {
                          status: "稳固",
                          correctStreak: threshold,
                          wrongCount: 0,
                          mastery: 100,
                        });
                        setNotice("已标记为掌握，并从此视图的错题列表移除");
                      }}
                    >
                      <CheckCircle2 />
                      标为掌握
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigate(`/banks/${bankId}/practice?mode=mistakes`)
                      }
                    >
                      练习
                      <ArrowRight />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {mistakes.length === 0 && (
          <Card>
            <CardContent className="py-16 text-center">
              <CheckCircle2 className="mx-auto size-9 text-primary" />
              <h2 className="mt-3 text-sm font-semibold">这里已经清空了</h2>
              <p className="mt-2 text-xs text-muted-foreground">
                没有匹配的错题，或者所有错题都已连续答对。
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
