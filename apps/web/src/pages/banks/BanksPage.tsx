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
  Play,
  Trash2,
  Upload,
} from "lucide-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BankMark, PageHeader, ProgressBar } from "@/components/shared";
import {
  BANK_ICON_PRESETS,
  DEFAULT_BANK_COLOR,
  DEFAULT_BANK_ICON,
} from "@/config/bank-appearance";
import { dateKey } from "@/model/planning";
import type { Bank } from "@/model/mock-data";
import { useAppStore, usePlan } from "@/model/store";
import { bankFormSchema } from "@/lib/validation";
import { cn, labelFrom } from "@/lib/utils";
import { HexColorInput, HexColorPicker } from "react-colorful";

export function BanksPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const { data: planDays } = usePlan();
  const planProjects = new Map(
    planDays?.[0]?.projects.map((project) => [project.id, project]),
  );
  const addBank = useAppStore((state) => state.addBank);
  const updateBank = useAppStore((state) => state.updateBank);
  const deleteBank = useAppStore((state) => state.deleteBank);
  const filters = useSearch({ from: "/auth/layout/banks" });
  const { q: query = "", layout = "list" } = filters;
  const update = (patch: typeof filters) =>
    void navigate({
      to: "/banks",
      search: { ...filters, ...patch },
      replace: true,
      resetScroll: false,
    });
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Bank | null>(null);
  const [deleting, setDeleting] = useState<Bank | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [targetBankId, setTargetBankId] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
    examDate: "",
    targetScore: 85,
    icon: DEFAULT_BANK_ICON,
    color: DEFAULT_BANK_COLOR,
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
            icon: bank.icon ?? DEFAULT_BANK_ICON,
            color: bank.color,
          }
        : {
            name: "",
            description: "",
            examDate: "",
            targetScore: 85,
            icon: DEFAULT_BANK_ICON,
            color: DEFAULT_BANK_COLOR,
          },
    );
    setEditorOpen(true);
  };

  const [saving, setSaving] = useState(false);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = bankFormSchema.safeParse(form);
    if (saving || !parsed.success) return;
    const data = parsed.data;
    setSaving(true);
    try {
      if (editing) {
        await updateBank(editing.id, data);
        setNotice(t("banks.list.saved", { name: data.name }));
      } else {
        const bank: Bank = {
          id: `bank-${Date.now()}`,
          name: data.name,
          code: "NEW·BANK",
          description: data.description || t("banks.list.defaultDescription"),
          color: data.color,
          icon: data.icon,
          examDate: data.examDate,
          daysLeft: 20,
          targetScore: data.targetScore,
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

  const confirmImport = () => {
    if (targetBankId) {
      void navigate({
        to: "/banks/$bankId/import",
        params: { bankId: targetBankId },
      });
      setImportOpen(false);
      setTargetBankId("");
    }
  };

  return (
    <div className="page-enter">
      <PageHeader title={t("banks.list.title")} />
      {notice && (
        <div className="mb-4 flex items-center gap-2 border-b pb-3 text-xs text-primary">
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
            onChange={(event) => update({ q: event.target.value || undefined })}
            placeholder={t("banks.list.searchPlaceholder")}
            className="pl-9"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => update({ layout: "grid" })}
              aria-pressed={layout === "grid"}
              className="text-muted-foreground aria-pressed:text-foreground"
              aria-label={t("banks.list.gridView")}
            >
              <Grid2X2 />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => update({ layout: undefined })}
              aria-pressed={layout === "list"}
              className="text-muted-foreground aria-pressed:text-foreground"
              aria-label={t("banks.list.listView")}
            >
              <List />
            </Button>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setTargetBankId(banks[0]?.id ?? "");
              setImportOpen(true);
            }}
          >
            <Upload />
            {t("banks.list.importQuestions")}
          </Button>
          <Button onClick={() => openEditor()}>
            <Plus />
            {t("banks.list.newProject")}
          </Button>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="border-t py-16 text-center">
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
        </div>
      ) : (
        <div
          className={cn(
            "@container grid grid-cols-1 gap-x-8",
            layout === "grid" && "md:grid-cols-2 2xl:grid-cols-3",
          )}
        >
          {filtered.map((bank) => {
            const forecast = planProjects.get(bank.id)?.score;
            return (
              <article
                key={bank.id}
                className={cn(
                  "group relative isolate grid min-w-0 grid-cols-1 items-center gap-3 border-t py-4 transition-colors hover:bg-muted/30",
                  layout === "list" &&
                    "@4xl:grid-cols-[minmax(0,1fr)_15rem_9rem_9rem_10rem] @4xl:gap-5 @4xl:py-3",
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <BankMark icon={bank.icon} color={bank.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <h2 className="min-w-0 text-sm font-semibold">
                      <button
                        type="button"
                        className="block max-w-full truncate after:absolute after:inset-0 after:z-10 focus-visible:underline"
                        onClick={() =>
                          navigate({
                            to: "/banks/$bankId",
                            params: { bankId: bank.id },
                          })
                        }
                      >
                        {bank.name}
                      </button>
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground wrap-anywhere">
                      {bank.description}
                    </p>
                    <div
                      className={cn(
                        "mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground",
                        layout === "list" && "@4xl:hidden",
                      )}
                    >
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
                          className="relative z-20"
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
                        onClick={() =>
                          navigate({
                            to: "/banks/$bankId/import",
                            params: { bankId: bank.id },
                          })
                        }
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
                <div className="grid grid-cols-3 gap-2 text-sm font-medium tabular-nums">
                  <div>
                    <div>{bank.questionCount}</div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {t("banks.list.totalQuestions")}
                    </div>
                  </div>
                  <div>
                    <div>{bank.accuracy}%</div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {t("banks.list.accuracy")}
                    </div>
                  </div>
                  <div>
                    <div>
                      {forecast == null
                        ? t("banks.overview.noForecast")
                        : forecast}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {t("banks.list.predictedScore")}
                    </div>
                  </div>
                </div>
                <div>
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
                  />
                </div>
                <div
                  className={cn(
                    "hidden min-w-0 flex-col",
                    layout === "list" && "@4xl:flex",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium tabular-nums">
                    <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">
                      {bank.examDate || t("banks.list.noExamPlan")}
                    </span>
                  </div>
                  {bank.examDate && (
                    <div className="mt-0.5 pl-5 text-[10px] text-muted-foreground tabular-nums">
                      {t("banks.list.examDaysLeft", {
                        days: remainingDays(bank.examDate),
                      })}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1 [&_button]:relative [&_button]:z-20">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("banks.layout.practiceAction")}
                          className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 any-pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100"
                          onClick={() =>
                            navigate({
                              to: "/banks/$bankId/practice",
                              params: { bankId: bank.id },
                            })
                          }
                        />
                      }
                    >
                      <Play />
                    </TooltipTrigger>
                    <TooltipContent>
                      {t("banks.layout.practiceAction")}
                    </TooltipContent>
                  </Tooltip>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      navigate({
                        to: "/banks/$bankId",
                        params: { bankId: bank.id },
                      })
                    }
                  >
                    {t("banks.list.enterProject")}
                    <ArrowRight />
                  </Button>
                </div>
              </article>
            );
          })}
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
                  {t("banks.list.iconLabel")}
                </label>
                <div className="grid grid-cols-6 gap-1.5">
                  {BANK_ICON_PRESETS.map(({ id, icon: Icon }) => {
                    const selected = form.icon === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={t(`banks.list.iconNames.${id}`)}
                        aria-pressed={selected}
                        onClick={() =>
                          setForm((current) => ({ ...current, icon: id }))
                        }
                        className={cn(
                          "flex size-9 items-center justify-center rounded-lg border border-input transition-colors hover:bg-muted",
                          selected && "border-transparent",
                        )}
                        style={
                          selected
                            ? {
                                backgroundColor: `${form.color}1a`,
                                borderColor: form.color,
                                color: form.color,
                              }
                            : undefined
                        }
                      >
                        <Icon className="size-4" />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.list.colorLabel")}
                </label>
                <div className="flex items-center gap-3">
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-2 font-mono text-xs"
                          aria-label={t("banks.list.colorPicker")}
                        >
                          <span
                            className="size-4 rounded-full border border-input"
                            style={{ backgroundColor: form.color }}
                          />
                          {form.color}
                        </Button>
                      }
                    />
                    <PopoverContent align="start" className="w-auto gap-3 p-3">
                      <HexColorPicker
                        color={form.color}
                        onChange={(color) =>
                          setForm((current) => ({ ...current, color }))
                        }
                      />
                      <HexColorInput
                        color={form.color}
                        onChange={(color) =>
                          setForm((current) => ({ ...current, color }))
                        }
                        prefixed
                        className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                      />
                    </PopoverContent>
                  </Popover>
                  <BankMark icon={form.icon} color={form.color} size="sm" />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.list.descriptionLabel")}
                </label>
                <Textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder={t("banks.list.descriptionPlaceholder")}
                  className="min-h-20 bg-background"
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
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("banks.list.importDialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("banks.list.importDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          {banks.length > 0 ? (
            <div className="space-y-4 py-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.list.importTargetLabel")}
                </label>
                <Select
                  itemToStringLabel={labelFrom(
                    banks.map((bank) => ({
                      value: bank.id,
                      label: bank.name,
                    })),
                  )}
                  value={targetBankId}
                  onValueChange={(v) => v && setTargetBankId(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {banks.map((bank) => (
                      <SelectItem key={bank.id} value={bank.id}>
                        {bank.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <div className="py-4 text-sm text-muted-foreground">
              {t("banks.list.importNoProjectHint")}
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            {banks.length > 0 ? (
              <Button
                type="button"
                disabled={!targetBankId}
                onClick={confirmImport}
              >
                <ArrowRight />
                {t("banks.list.importConfirm")}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  openEditor();
                }}
              >
                <Plus />
                {t("banks.list.newProject")}
              </Button>
            )}
          </DialogFooter>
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
