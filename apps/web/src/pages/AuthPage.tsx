import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  ListTodo,
  LockKeyhole,
  Mail,
  User,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("kuro@example.com");
  const [password, setPassword] = useState("cramflow");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  let submitLabel = "登录并进入工作台";
  if (isRegister) submitLabel = "创建并进入工作台";
  if (loading) submitLabel = "正在进入…";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.includes("@")) {
      setError("请输入有效的邮箱地址");
      return;
    }
    if (password.length < 6) {
      setError("密码至少需要 6 位");
      return;
    }
    if (isRegister && !name.trim()) {
      setError("请输入你的称呼");
      return;
    }
    if (isRegister && password !== confirm) {
      setError("两次输入的密码不一致");
      return;
    }
    setError("");
    setLoading(true);
    window.setTimeout(() => navigate("/dashboard"), 450);
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden border-r bg-[#f0eadc] p-12 lg:flex lg:flex-col">
        <Link to="/dashboard" className="relative flex items-center gap-3">
          <span className="text-foreground">
            <BookOpen className="size-5" />
          </span>
          <span className="font-heading text-xl font-semibold tracking-[-0.04em]">
            CramFlow
          </span>
        </Link>
        <div className="relative my-auto max-w-lg">
          <div className="mb-6 flex items-center gap-2 text-xs text-[#806136]">
            <BookOpen className="size-3.5" />
            让每一次复习都有明确收益
          </div>
          <h1 className="font-heading text-[44px] leading-[1.18] font-medium tracking-[-0.05em]">
            不是刷更多题，
            <br />
            而是在<span className="text-[#927044]">对的时刻</span>
            <br />
            遇见对的题。
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-muted-foreground">
            把备考目标拆成今天能完成的任务。根据你的学习进度安排复习，
            把有限的时间留给最值得巩固的内容。
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4">
            <div className="border-t border-[#d8cfbc] pt-4">
              <CalendarDays className="size-4 text-[#927044]" />
              <div className="mt-3 text-sm font-medium">目标日驱动规划</div>
              <div className="mt-1 text-xs leading-5 text-muted-foreground">
                按天安排，不再盲目刷题
              </div>
            </div>
            <div className="border-t border-[#d8cfbc] pt-4">
              <ListTodo className="size-4 text-[#927044]" />
              <div className="mt-3 text-sm font-medium">跨项目智能队列</div>
              <div className="mt-1 text-xs leading-5 text-muted-foreground">
                收益优先，集中消除遗忘
              </div>
            </div>
          </div>
        </div>
        <div className="relative flex items-center gap-2 text-[11px] text-muted-foreground">
          <CheckCircle2 className="size-3.5" />
          无需登录即可体验完整功能
        </div>
      </section>
      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="page-enter w-full max-w-[420px]">
          <Link
            to="/dashboard"
            className="mb-10 flex items-center gap-2 lg:hidden"
          >
            <span className="text-foreground">
              <BookOpen className="size-5" />
            </span>
            <span className="font-heading text-lg font-semibold">CramFlow</span>
          </Link>
          <div>
            <div className="text-[11px] font-medium text-muted-foreground">
              {isRegister ? "Create workspace" : "Welcome back"}
            </div>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.045em]">
              {isRegister ? "创建你的学习空间" : "继续你的复习节奏"}
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              {isRegister
                ? "注册仅作界面演示，不会创建真实账号。"
                : "登录仅作界面演示，也可以直接进入工作台。"}
            </p>
          </div>
          <form onSubmit={submit} className="mt-8 space-y-4">
            {isRegister && (
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  你的称呼
                </label>
                <div className="relative">
                  <User className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="例如：Kuro"
                    className="h-11 pl-10"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium">邮箱</label>
              <div className="relative">
                <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="h-11 pl-10"
                />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium">密码</label>
                {!isRegister && (
                  <button
                    type="button"
                    onClick={() =>
                      setError("演示版本无需找回密码，可直接进入体验")
                    }
                    className="text-[11px] text-primary hover:underline"
                  >
                    忘记密码？
                  </button>
                )}
              </div>
              <div className="relative">
                <LockKeyhole className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11 px-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label="显示或隐藏密码"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            {isRegister && (
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  确认密码
                </label>
                <Input
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder="再次输入密码"
                  className="h-11"
                />
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-[#ce7656]/20 bg-[#ce7656]/[0.06] px-4 py-3 text-xs text-[#b65c3e]">
                {error}
              </div>
            )}
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {submitLabel}
              <ArrowRight />
            </Button>
          </form>
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[10px] text-muted-foreground">或者</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={() => navigate("/dashboard")}
          >
            暂不登录，直接体验
            <ArrowRight />
          </Button>
          <p className="mt-7 text-center text-xs text-muted-foreground">
            {isRegister ? "已经有账号？" : "还没有学习空间？"}
            <Link
              to={isRegister ? "/login" : "/register"}
              className={cn("ml-1 font-medium text-primary hover:underline")}
            >
              {isRegister ? "返回登录" : "立即注册"}
            </Link>
          </p>
          <p className="mt-10 text-center text-[10px] leading-5 text-muted-foreground">
            继续即代表你理解这是一个纯前端演示。
            <br />
            不会提交、保存或验证任何账号信息。
          </p>
        </div>
      </section>
    </div>
  );
}
