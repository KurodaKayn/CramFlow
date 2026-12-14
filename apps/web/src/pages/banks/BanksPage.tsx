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
import { useTranslation } from "react-i18next";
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
import { dateKey } from "@/model/planning";
import type { Bank } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

const colors = ["#9a7448", "#ad8050", "#847b6d", "#9b7380", "#8a7b66"];

export function BanksPage() {
  const { t } = useTranslation();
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
  // daysLeft 是服务端的历史字段，展示时按考试日与本地今天重算
  const [today] = useState(() => dateKey(new Date()));
  const remainingDays = (examDate: string) =>
    Math.max(
      0,
      Math.round(
        (Date.parse(`${examDate}T00:00:00`) - Date.parse(`${today}T00:00:00`)) /
          86400000,
      ),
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

  const [saving, setSaving] = useState(false);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    try {
      if (editing) {
        await updateBank(editing.id, form);
        setNotice(t("banks.list.saved", { name: form.name }));
      } else {
        const bank: Bank = {
          id: `bank-${Date.now()}`,
          name: form.name,
          code: "NEW·BANK",
          description: form.description || t("banks.list.defaultDescription"),
          color: colors[banks.length % colors.length]!,
          examDate: form.examDate,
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
          lastStudy: t("banks.list.notStarted"),
        };
        await addBank(bank);
        setNotice(t("banks.list.created", { name: bank.name }));
      }
      setEditorOpen(false);
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow={t("banks.list.eyebrow")}
        title={t("banks.list.title")}
        description={t("banks.list.description")}
        actions={
          <Button onClick={() => openEditor()}>
            <Plus />
            {t("banks.list.newProject")}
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
            {t("common.close")}
          </button>
        </div>
      )}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-sm">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("banks.list.searchPlaceholder")}
            className="pl-9"
          />
        </div>
        <div className="ml-auto flex rounded-lg border bg-card p-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setLayout("grid")}
            className={layout === "grid" ? "bg-muted" : ""}
            aria-label={t("banks.list.gridView")}
          >
            <Grid2X2 />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setLayout("list")}
            className={layout === "list" ? "bg-muted" : ""}
            aria-label={t("banks.list.listView")}
          >
            <List />
          </Button>
        </div>
      </div>
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BookOpen className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-3 text-sm font-semibold">
              {t("banks.list.empty")}
            </h2>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("banks.list.emptyHint")}
            </p>
            <Button className="mt-4" onClick={() => openEditor()}>
              <Plus />
              {t("banks.list.newProjectShort")}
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
                      {bank.examDate
                        ? t("banks.list.examInfo", {
                            date: bank.examDate,
                            days: remainingDays(bank.examDate),
                          })
                        : t("banks.list.noExamPlan")}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("banks.list.projectActions")}
                        />
                      }
                    >
                      <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEditor(bank)}>
                        <Pencil />
                        {t("banks.list.editProject")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => navigate(`/banks/${bank.id}/import`)}
                      >
                        <Plus />
                        {t("banks.list.importQuestions")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleting(bank)}
                      >
                        <Trash2 />
                        {t("banks.list.deleteProject")}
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
                      {t("banks.list.totalQuestions")}
                    </div>
                  </div>
                  <div className="border-l pl-3">
                    <div className="text-lg font-semibold">
                      {bank.accuracy}%
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {t("banks.list.accuracy")}
                    </div>
                  </div>
                  <div className="border-l pl-3">
                    <div className="flex items-center gap-1 text-lg font-semibold">
                      <Target className="size-3.5 text-primary" />
                      {bank.predictedScore}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {t("banks.list.predictedScore")}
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
                    <span className="text-muted-foreground">
                      {t("banks.list.masteryProgress")}
                    </span>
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
                    {t("banks.list.enterProject")}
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
                {t("banks.list.createAnother")}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                {t("banks.list.createAnotherHint")}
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
                {editing
                  ? t("banks.list.editTitle")
                  : t("banks.list.createTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("banks.list.dialogDescription")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.list.nameLabel")}
                </label>
                <Input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder={t("banks.list.namePlaceholder")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.list.descriptionLabel")}
                </label>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder={t("banks.list.descriptionPlaceholder")}
                  className="min-h-20 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {t("banks.list.dialogHint")}
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit">
                {editing ? t("banks.list.saveChanges") : t("banks.list.create")}
              </Button>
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
            <DialogTitle>
              {t("banks.list.deleteTitle", { name: deleting?.name })}
            </DialogTitle>
            <DialogDescription>
              {t("banks.list.deleteDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (deleting) {
                  try {
                    await deleteBank(deleting.id);
                    setNotice(t("banks.list.deleted", { name: deleting.name }));
                    setDeleting(null);
                  } catch (error) {
                    setNotice((error as Error).message);
                  }
                }
              }}
            >
              {t("banks.list.confirmDelete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
