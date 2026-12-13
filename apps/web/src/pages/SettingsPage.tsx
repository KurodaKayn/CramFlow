import { useEffect, useState } from "react";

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
import { useAppStore, type ThemeMode } from "@/model/store";
import { cn } from "@/lib/utils";

import { models, removeModel, saveModel } from "@/lib/models";
interface ModelKey {
  id: string;
  provider: string;
  model: string;
  key: string;
  storage: "local" | "remote";
  baseUrl: string;
}

function keyLabel(item: ModelKey, visible: boolean) {
  if (!item.key) return "已加密保存，不回显";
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
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full bg-muted transition",
        checked && "bg-primary",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

export function SettingsPage() {
  const { user, logout } = useAuthStore();
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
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
    provider: "OpenAI 兼容",
    model: "gpt-4.1-mini",
    key: "",
    storage: "remote" as "local" | "remote",
    baseUrl: "https://api.openai.com/v1",
  });

  const saveNotice = () => setNotice("设置已保存");
  void saveNotice;

  const themeOptions: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: "light", label: "浅色", icon: Sun },
    { id: "dark", label: "深色", icon: Moon },
    { id: "system", label: "跟随系统", icon: Monitor },
  ];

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
            关闭
          </button>
        </div>
      )}

      <section className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold">外观与阅读</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            修改即时生效，无需单独保存。
          </p>
        </div>
        <div className="space-y-5 border-t pt-5">
          <div>
            <label className="mb-2 block text-xs font-medium">主题模式</label>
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
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">界面字号</span>
              <span className="text-muted-foreground">{fontScale}%</span>
            </div>
            <input
              type="range"
              min="90"
              max="115"
              step="5"
              value={fontScale}
              onChange={(event) => setFontScale(Number(event.target.value))}
              className="mt-3 w-full accent-[var(--primary)]"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium">减少动态效果</div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">
                关闭页面进入动画和大部分过渡
              </div>
            </div>
            <Toggle
              checked={reduceMotion}
              onChange={() => setReduceMotion(!reduceMotion)}
              label="减少动态效果"
            />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold">练习偏好</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            这些偏好会应用于今日练习与项目抽题练习。
          </p>
        </div>
        <div className="space-y-5 border-t pt-5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">默认每日投入</span>
              <span className="text-muted-foreground">{dailyMinutes} 分钟</span>
            </div>
            <input
              type="range"
              min="15"
              max="120"
              step="5"
              value={dailyMinutes}
              onChange={(event) => setDailyMinutes(Number(event.target.value))}
              className="mt-3 w-full accent-[var(--primary)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">
              错题自动移出阈值
            </label>
            <div className="flex items-center gap-3">
              <select
                value={wrongThreshold}
                onChange={(event) =>
                  void setWrongThreshold(Number(event.target.value)).catch(
                    (error) => setNotice(error.message),
                  )
                }
                className="h-8 rounded-md border bg-background px-3 text-xs"
              >
                <option value="1">连续答对 1 次</option>
                <option value="2">连续答对 2 次</option>
                <option value="3">连续答对 3 次</option>
                <option value="4">连续答对 4 次</option>
              </select>
              <span className="text-[10px] text-muted-foreground">
                任何一次答错会重新计数
              </span>
            </div>
          </div>
          <div className="space-y-3 pt-1">
            {[
              {
                label: "题目乱序",
                note: "每次练习随机排列推荐队列",
                value: shuffleQuestions,
                toggle: () => setShuffleQuestions(!shuffleQuestions),
              },
              {
                label: "选项乱序",
                note: "客观题选项随机排列",
                value: shuffleOptions,
                toggle: () => setShuffleOptions(!shuffleOptions),
              },
              {
                label: "答对后自动下一题",
                note: "停留 1.5 秒后自动进入下一题",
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
            <h3 className="text-sm font-semibold">模型与 API Key</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              API Key 只会以密文保存在服务端，不会在列表中回显。
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setKeyOpen(true)}>
            <Plus />
            添加 Key
          </Button>
        </div>
        <div className="space-y-3 border-t pt-5">
          {keys.length === 0 && (
            <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
              尚未配置模型 Key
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
                  <span className="text-xs font-semibold">{item.provider}</span>
                  <Badge
                    variant={item.storage === "local" ? "secondary" : "outline"}
                    className="text-[9px]"
                  >
                    {item.storage === "local" ? "本地存储" : "远端托管"}
                  </Badge>
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {item.model}
                </div>
                <div className="mt-1.5 font-mono text-[11px]">
                  {keyLabel(item, visibleKeys.has(item.id))}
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
                    aria-label="显示或隐藏 Key"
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
                        setNotice("模型配置已删除");
                      })
                      .catch((error) => setNotice(error.message));
                  }}
                  aria-label="删除 Key"
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
          <div className="rounded-md bg-muted/40 p-3 text-[11px] leading-5 text-muted-foreground">
            <ShieldCheck className="mr-1.5 inline size-3" />
            本地 Key 保存在浏览器 IndexedDB，直接请求模型服务。远端 Key
            由服务端加密托管。
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold">账号</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {user?.email.endsWith("@example.invalid")
              ? "体验账号退出后无法找回。"
              : "已登录"}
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
            退出到登录页
          </Button>
        </div>
      </section>

      <Dialog open={keyOpen} onOpenChange={setKeyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加模型 Key</DialogTitle>
            <DialogDescription>
              选择服务提供商、模型和存储位置。此处只更新 Mock 列表。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium">提供商</label>
              <select
                value={keyForm.provider}
                onChange={(event) =>
                  setKeyForm({
                    ...keyForm,
                    key: "",
                    model: "",
                    provider: event.target.value,
                    baseUrl:
                      new Map([
                        ["Anthropic Claude", "https://api.anthropic.com/v1"],
                        ["OpenAI 兼容", "https://api.openai.com/v1"],
                      ]).get(event.target.value) ?? "",
                  })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-xs"
              >
                <option>OpenAI 兼容</option>
                <option>Anthropic Claude</option>
                <option>自定义网关</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                模型名称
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
                接口地址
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
              <select
                aria-label="保存位置"
                className="mt-3 border p-2 w-full"
                value={keyForm.storage}
                onChange={(e) =>
                  setKeyForm({
                    ...keyForm,
                    storage: e.target.value === "local" ? "local" : "remote",
                  })
                }
              >
                <option value="local">本地 · 浏览器直连</option>
                <option value="remote">远端 · 加密托管</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setKeyOpen(false)}>
              取消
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
                    setNotice("模型配置已保存");
                  })
                  .catch((error) => setNotice(error.message))
                  .finally(() => setKeyBusy(false));
              }}
            >
              添加 Key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
