import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Grid2X2,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { BankMark, PageHeader, ProgressBar } from "@/components/shared";
import type { Bank } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

const colors = ["#9a7448", "#ad8050", "#847b6d", "#9b7380", "#8a7b66"];

export function BanksPage() {
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const addBank = useAppStore((state) => state.addBank);
  const updateBank = useAppStore((state) => state.updateBank);
  const deleteBank = useAppStore((state) => state.deleteBank);
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "list">("list");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Bank | null>(null);
  const [deleting, setDeleting] = useState<Bank | null>(null);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
    examDate: "",
    targetScore: 85,
  });
  const filtered = banks.filter(
    (bank) =>
      bank.name.toLowerCase().includes(query.toLowerCase()) ||
      bank.description.includes(query),
  );

  const openEditor = (bank?: Bank) => {
    setEditing(bank ?? null);
    setForm(
      bank
        ? {
            name: bank.name,
            description: bank.description,
            examDate: bank.examDate,
            targetScore: bank.targetScore,
          }
        : { name: "", description: "", examDate: "", targetScore: 85 },
    );
    setEditorOpen(true);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    if (editing) {
      updateBank(editing.id, form);
      setNotice(`已保存「${form.name}」的设置`);
    } else {
      const bank: Bank = {
        id: `bank-${Date.now()}`,
        name: form.name,
        code: "NEW·BANK",
        description: form.description || "还没有添加项目描述",
        color: colors[banks.length % colors.length]!,
        examDate: form.examDate || "12 月 31 日",
        daysLeft: 20,
        targetScore: form.targetScore,
        predictedScore: 60,
        accuracy: 0,
        questionCount: 0,
        mastered: 0,
        highRisk: 0,
        todayTotal: 0,
        todayDone: 0,
        dailyMinutes: 15,
        lastStudy: "尚未开始",
      };
      addBank(bank);
      setNotice(`已创建「${bank.name}」，现在可以导入题目`);
    }
    setEditorOpen(false);
  };

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Content library"
        title="复习项目"
        description="项目是题目的容器。每个项目独立管理题库与记忆状态，再由复习规划统一安排。"
        actions={
          <Button onClick={() => openEditor()}>
            <Plus />
            新建复习项目
          </Button>
        }
      />
      {notice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-xs text-primary">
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
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-sm">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索项目名称或描述…"
            className="pl-9"
          />
        </div>
        <div className="ml-auto flex rounded-lg border bg-card p-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setLayout("grid")}
            className={layout === "grid" ? "bg-muted" : ""}
            aria-label="卡片视图"
          >
            <Grid2X2 />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setLayout("list")}
            className={layout === "list" ? "bg-muted" : ""}
            aria-label="列表视图"
          >
            <List />
          </Button>
        </div>
      </div>
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BookOpen className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-3 text-sm font-semibold">没有找到复习项目</h2>
            <p className="mt-2 text-xs text-muted-foreground">
              换个关键词，或创建一个新项目。
            </p>
            <Button className="mt-4" onClick={() => openEditor()}>
              <Plus />
              新建项目
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div
          className={cn(
            "grid gap-4",
            layout === "grid"
              ? "md:grid-cols-2 2xl:grid-cols-3"
              : "grid-cols-1",
          )}
        >
          {filtered.map((bank) => (
            <Card
              key={bank.id}
              className="group rounded-none border-0 border-b bg-transparent transition-colors hover:bg-muted/25"
            >
              <CardContent
                className={cn(
                  "p-5",
                  layout === "list" && "md:flex md:items-center md:gap-6",
                )}
              >
                <div className="flex items-start gap-4">
                  <BankMark name={bank.name} color={bank.color} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-base font-semibold">
                        {bank.name}
                      </h2>
                      <Badge variant="secondary">{bank.code}</Badge>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {bank.description}
                    </p>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <CalendarDays className="size-3.5" />
                      {bank.examDate} · {bank.daysLeft} 天后
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="项目操作"
                        />
                      }
                    >
                      <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEditor(bank)}>
                        <Pencil />
                        编辑项目
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => navigate(`/banks/${bank.id}/import`)}
                      >
                        <Plus />
                        导入题目
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleting(bank)}
                      >
                        <Trash2 />
                        删除项目
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div
                  className={cn(
                    "mt-5 grid grid-cols-3 gap-3",
                    layout === "list" && "md:mt-0 md:min-w-[310px]",
                  )}
                >
                  <div className="border-l pl-3">
                    <div className="text-lg font-semibold">
                      {bank.questionCount}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      全部题目
                    </div>
                  </div>
                  <div className="border-l pl-3">
                    <div className="text-lg font-semibold">
                      {bank.accuracy}%
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      作答正确率
                    </div>
                  </div>
                  <div className="border-l pl-3">
                    <div className="flex items-center gap-1 text-lg font-semibold">
                      <Target className="size-3.5 text-primary" />
                      {bank.predictedScore}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      预期得分
                    </div>
                  </div>
                </div>
                <div
                  className={cn(
                    "mt-5",
                    layout === "list" && "md:mt-0 md:min-w-48",
                  )}
                >
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">掌握进度</span>
                    <span>
                      {bank.questionCount
                        ? Math.round((bank.mastered / bank.questionCount) * 100)
                        : 0}
                      %
                    </span>
                  </div>
                  <ProgressBar
                    value={
                      bank.questionCount
                        ? (bank.mastered / bank.questionCount) * 100
                        : 0
                    }
                    color={bank.color}
                  />
                  <Button
                    variant="outline"
                    className="mt-4 w-full group-hover:border-primary/30"
                    onClick={() => navigate(`/banks/${bank.id}`)}
                  >
                    进入项目
                    <ArrowRight />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {layout === "grid" && (
            <button
              type="button"
              onClick={() => openEditor()}
              className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed text-muted-foreground transition hover:border-primary/40 hover:bg-primary/[0.025] hover:text-primary"
            >
              <span className="flex size-11 items-center justify-center rounded-full border bg-card">
                <Plus className="size-5" />
              </span>
              <span className="mt-3 text-sm font-medium">
                创建另一个复习项目
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                从文件、文本或截图快速开始
              </span>
            </button>
          )}
        </div>
      )}

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent>
          <form onSubmit={save}>
            <DialogHeader>
              <DialogTitle>
                {editing ? "编辑复习项目" : "新建复习项目"}
              </DialogTitle>
              <DialogDescription>
                设置目标后，即可导入题目并加入全局复习规划。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  项目名称
                </label>
                <Input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="例如：数据结构"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  项目描述
                </label>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="这门项目主要覆盖哪些内容？"
                  className="min-h-20 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    考试日期
                  </label>
                  <Input
                    value={form.examDate}
                    onChange={(event) =>
                      setForm({ ...form, examDate: event.target.value })
                    }
                    placeholder="例如：1 月 10 日"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    目标分数
                  </label>
                  <Input
                    type="number"
                    min="60"
                    max="100"
                    value={form.targetScore}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        targetScore: Number(event.target.value),
                      })
                    }
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
              >
                取消
              </Button>
              <Button type="submit">{editing ? "保存修改" : "创建项目"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除「{deleting?.name}」？</DialogTitle>
            <DialogDescription>
              项目及其 Mock 题目将从本次会话移除，此操作不会影响任何真实数据。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleting) {
                  deleteBank(deleting.id);
                  setNotice(`已删除「${deleting.name}」`);
                  setDeleting(null);
                }
              }}
            >
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
