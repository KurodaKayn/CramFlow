import { useEffect, useState } from "react";

import { useTranslation } from "react-i18next";
import {
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  Monitor,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { useAuthStore } from "@/model/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useAppStore, type ThemeMode } from "@/model/store";
import { cn, labelFrom } from "@/lib/utils";
import { translateError } from "@/lib/i18n";

import { models, removeModel, saveModel } from "@/lib/models";
interface ModelKey {
  id: string;
  provider: string;
  model: string;
  key: string;
  storage: "local" | "remote";
  baseUrl: string;
}

const providerIds = ["openai", "anthropic", "custom"] as const;
type ProviderId = (typeof providerIds)[number];

function providerLabel(provider: string, t: (key: string) => string) {
  if (provider === "anthropic") return t("settings.provider.anthropic");
  if (provider === "custom") return t("settings.provider.custom");
  if (provider === "openai" || provider === "openai-compatible")
    return t("settings.provider.openai");
  return provider;
}

function keyLabel(item: ModelKey, visible: boolean, hidden: string) {
  if (!item.key) return hidden;
  return visible ? item.key : "••••••••••••••••••••••••";
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuthStore();
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  const language = useAppStore((state) => state.language);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const fontScale = useAppStore((state) => state.fontScale);
  const setFontScale = useAppStore((state) => state.setFontScale);
  const reduceMotion = useAppStore((state) => state.reduceMotion);
  const setReduceMotion = useAppStore((state) => state.setReduceMotion);
  const wrongThreshold = useAppStore((state) => state.wrongThreshold);
  const setWrongThreshold = useAppStore((state) => state.setWrongThreshold);
  const dailyMinutes = useAppStore((state) => state.dailyMinutes);
  const setDailyMinutes = useAppStore((state) => state.setDailyMinutes);

  const {
    practice: { shuffleQuestions, shuffleOptions, autoNext },
    configure,
  } = useAppStore();
  const setShuffleQuestions = (v: boolean) =>
    configure({ shuffleQuestions: v });
  const setShuffleOptions = (v: boolean) => configure({ shuffleOptions: v });
  const setAutoNext = (v: boolean) => configure({ autoNext: v });
  const [notice, setNotice] = useState("");
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set());
  const [keys, setKeys] = useState<ModelKey[]>([]);
  useEffect(() => {
    const load = async () => {
      try {
        setKeys(await models(useAppStore.getState().owner));
      } catch (error) {
        setNotice((error as Error).message);
      }
    };
    void load();
  }, []);
  const [keyForm, setKeyForm] = useState({
    provider: "openai" as ProviderId,
    model: "gpt-4.1-mini",
    key: "",
    storage: "remote" as "local" | "remote",
    baseUrl: "https://api.openai.com/v1",
  });

  const saveNotice = () => setNotice(t("settings.saved"));
  void saveNotice;

  const themeOptions: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: "light", label: t("settings.appearance.themeLight"), icon: Sun },
    { id: "dark", label: t("settings.appearance.themeDark"), icon: Moon },
    {
      id: "system",
      label: t("settings.appearance.themeSystem"),
      icon: Monitor,
    },
  ];

  const languageOptions = [
    { id: "zh" as const, label: t("language.zh") },
    { id: "en" as const, label: t("language.en") },
  ];

  const baseUrlByProvider = new Map<string, string>([
    ["openai", "https://api.openai.com/v1"],
    ["anthropic", "https://api.anthropic.com/v1"],
    ["custom", ""],
  ]);

  return (
    <div className="page-enter mx-auto max-w-3xl space-y-10">
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/[0.06] px-4 py-2.5 text-xs text-primary">
          <CheckCircle2 className="size-4" />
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

      <section className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold">
            {t("settings.appearance.title")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("settings.appearance.note")}
          </p>
        </div>
        <div className="space-y-5 border-t pt-5">
          <div>
            <label className="mb-2 block text-xs font-medium">
              {t("settings.appearance.theme")}
            </label>
            <div className="flex items-center gap-2">
              {themeOptions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors",
                    theme === item.id
                      ? "border-primary bg-primary/[0.05]"
                      : "border-border hover:border-primary/30",
                  )}
                >
                  <item.icon className="size-3.5" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-2 block text-xs font-medium">
              {t("language.label")}
            </label>
            <div className="flex items-center gap-2">
              {languageOptions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLanguage(item.id)}
                  className={cn(
                    "rounded-md border px-3 py-2 text-xs transition-colors",
                    language === item.id
                      ? "border-primary bg-primary/[0.05]"
                      : "border-border hover:border-primary/30",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">
                {t("settings.appearance.fontSize")}
              </span>
              <span className="text-muted-foreground">{fontScale}%</span>
            </div>
            <Slider
              min={90}
              max={115}
              step={5}
              value={fontScale}
              onValueChange={(value) => setFontScale(Number(value))}
              className="mt-3 w-full"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium">
                {t("settings.appearance.reduceMotion")}
              </div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">
                {t("settings.appearance.reduceMotionNote")}
              </div>
            </div>
            <Toggle
              checked={reduceMotion}
              onChange={() => setReduceMotion(!reduceMotion)}
              label={t("settings.appearance.reduceMotion")}
            />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold">
            {t("settings.practice.title")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("settings.practice.note")}
          </p>
        </div>
        <div className="space-y-5 border-t pt-5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">
                {t("settings.practice.dailyMinutes")}
              </span>
              <span className="text-muted-foreground">
                {t("common.minutes", { n: dailyMinutes })}
              </span>
            </div>
            <Slider
              min={15}
              max={120}
              step={5}
              value={dailyMinutes}
              onValueChange={(value) => setDailyMinutes(Number(value))}
              className="mt-3 w-full"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">
              {t("settings.practice.threshold")}
            </label>
            <div className="flex items-center gap-3">
              <Select
                itemToStringLabel={labelFrom(
                  [1, 2, 3, 4].map((n) => ({
                    value: String(n),
                    label: t("settings.practice.streak", { n }),
                  })),
                )}
                value={String(wrongThreshold)}
                onValueChange={(v) => {
                  if (!v) return;
                  void setWrongThreshold(Number(v)).catch((error) =>
                    setNotice(error.message),
                  );
                }}
              >
                <SelectTrigger className="h-8 w-auto text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {t("settings.practice.streak", { n })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-[10px] text-muted-foreground">
                {t("settings.practice.thresholdNote")}
              </span>
            </div>
          </div>
          <div className="space-y-3 pt-1">
            {[
              {
                label: t("settings.practice.shuffleQuestions"),
                note: t("settings.practice.shuffleQuestionsNote"),
                value: shuffleQuestions,
                toggle: () => setShuffleQuestions(!shuffleQuestions),
              },
              {
                label: t("settings.practice.shuffleOptions"),
                note: t("settings.practice.shuffleOptionsNote"),
                value: shuffleOptions,
                toggle: () => setShuffleOptions(!shuffleOptions),
              },
              {
                label: t("settings.practice.autoNext"),
                note: t("settings.practice.autoNextNote"),
                value: autoNext,
                toggle: () => setAutoNext(!autoNext),
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs font-medium">{item.label}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {item.note}
                  </div>
                </div>
                <Toggle
                  checked={item.value}
                  onChange={item.toggle}
                  label={item.label}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">
              {t("settings.models.title")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("settings.models.note")}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setKeyOpen(true)}>
            <Plus />
            {t("settings.models.addKey")}
          </Button>
        </div>
        <div className="space-y-3 border-t pt-5">
          {keys.length === 0 && (
            <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
              {t("settings.models.empty")}
            </div>
          )}
          {keys.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-4 rounded-lg border p-4"
            >
              <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Bot className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold">
                    {providerLabel(item.provider, t)}
                  </span>
                  <Badge
                    variant={item.storage === "local" ? "secondary" : "outline"}
                    className="text-[9px]"
                  >
                    {item.storage === "local"
                      ? t("settings.models.storageLocal")
                      : t("settings.models.storageRemote")}
                  </Badge>
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {item.model}
                </div>
                <div className="mt-1.5 font-mono text-[11px]">
                  {keyLabel(
                    item,
                    visibleKeys.has(item.id),
                    t("settings.models.keyHidden"),
                  )}
                </div>
              </div>
              <div className="flex gap-1">
                {item.key && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() =>
                      setVisibleKeys((prev) => {
                        const n = new Set(prev);
                        if (n.has(item.id)) n.delete(item.id);
                        else n.add(item.id);
                        return n;
                      })
                    }
                    aria-label={t("settings.models.toggleKey")}
                  >
                    {visibleKeys.has(item.id) ? <EyeOff /> : <Eye />}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="hover:text-destructive"
                  onClick={() => {
                    void removeModel(useAppStore.getState().owner, item)
                      .then(() => {
                        setKeys((current) =>
                          current.filter((key) => key.id !== item.id),
                        );
                        setNotice(t("settings.models.deleted"));
                      })
                      .catch((error) =>
                        setNotice(translateError(error.message)),
                      );
                  }}
                  aria-label={t("settings.models.deleteKey")}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
          <div className="rounded-md bg-muted/40 p-3 text-[11px] leading-5 text-muted-foreground">
            <ShieldCheck className="mr-1.5 inline size-3" />
            {t("settings.models.securityNote")}
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold">
            {t("settings.account.title")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {user?.email.endsWith("@example.invalid")
              ? t("settings.account.guestNote")
              : t("settings.account.signedIn")}
          </p>
        </div>
        <div className="space-y-4 border-t pt-5">
          <div className="flex items-center gap-4">
            <span className="flex size-12 items-center justify-center rounded-full bg-[#e4d6bd] text-sm font-semibold text-[#594c37]">
              {user?.name.slice(0, 1)}
            </span>
            <div>
              <div className="text-xs font-semibold">{user?.name}</div>
              <div className="text-[10px] text-muted-foreground">
                {user?.email}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={() => void logout().catch((e) => setNotice(e.message))}
          >
            <LogOut />
            {t("settings.account.logout")}
          </Button>
        </div>
      </section>

      <Dialog open={keyOpen} onOpenChange={setKeyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.dialog.title")}</DialogTitle>
            <DialogDescription>
              {t("settings.dialog.description")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                {t("settings.dialog.provider")}
              </label>
              <Select
                itemToStringLabel={labelFrom(
                  providerIds.map((id) => ({
                    value: id,
                    label: providerLabel(id, t),
                  })),
                )}
                value={keyForm.provider}
                onValueChange={(v) => {
                  if (!v) return;
                  setKeyForm({
                    ...keyForm,
                    key: "",
                    model: "",
                    provider: v as ProviderId,
                    baseUrl: baseUrlByProvider.get(v) ?? "",
                  });
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {providerIds.map((id) => (
                    <SelectItem key={id} value={id}>
                      {providerLabel(id, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                {t("settings.dialog.model")}
              </label>
              <Input
                value={keyForm.model}
                onChange={(event) =>
                  setKeyForm({ ...keyForm, model: event.target.value })
                }
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                {t("settings.dialog.baseUrl")}
              </label>
              <Input
                value={keyForm.baseUrl}
                onChange={(event) =>
                  setKeyForm({ ...keyForm, baseUrl: event.target.value })
                }
                placeholder="https://api.openai.com/v1"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                API Key
              </label>
              <Input
                type="password"
                value={keyForm.key}
                onChange={(event) =>
                  setKeyForm({ ...keyForm, key: event.target.value })
                }
                placeholder="sk-…"
              />
              <Select
                aria-label={t("settings.dialog.storage")}
                itemToStringLabel={labelFrom([
                  { value: "local", label: t("settings.dialog.storageLocal") },
                  {
                    value: "remote",
                    label: t("settings.dialog.storageRemote"),
                  },
                ])}
                value={keyForm.storage}
                onValueChange={(v) => {
                  if (!v) return;
                  setKeyForm({
                    ...keyForm,
                    storage: v === "local" ? "local" : "remote",
                  });
                }}
              >
                <SelectTrigger className="mt-3 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">
                    {t("settings.dialog.storageLocal")}
                  </SelectItem>
                  <SelectItem value="remote">
                    {t("settings.dialog.storageRemote")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setKeyOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!keyForm.key.trim() || !keyForm.model.trim()}
              onClick={() => {
                if (keyBusy) return;
                setKeyBusy(true);
                void saveModel(useAppStore.getState().owner, keyForm)
                  .then((config) => {
                    setKeys((current) => [...current, config]);
                    setKeyForm({ ...keyForm, key: "" });
                    setKeyOpen(false);
                    setNotice(t("settings.models.saved"));
                  })
                  .catch((error) => setNotice(translateError(error.message)))
                  .finally(() => setKeyBusy(false));
              }}
            >
              {t("settings.models.addKey")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
