import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import logoLight from "@/assets/cramflow-logo.svg";
import logoDark from "@/assets/cramflow-logo-dark.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { questionSchema } from "@cramflow/shared";
import { useAuthStore } from "@/model/auth";

function Logo({ className = "h-14 w-14" }: { className?: string }) {
  return (
    <picture className={className}>
      <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
      <img src={logoLight} alt="CramFlow logo" className="h-full w-full" />
    </picture>
  );
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [registered, markRegistered] = useState(false);
  const [project, keepProject] = useState("");
  const [seeded, markSeeded] = useState(false);
  async function demo() {
    setLoading(true);
    setError("");
    try {
      const credentials = {
        email: `demo-${crypto.randomUUID()}@example.invalid`,
        password: crypto.randomUUID(),
        name: "体验用户",
      };
      const demoQuestions = [
        {
          type: "单选题",
          stem: "HTTP 资源未找到通常对应哪个状态码？",
          options: ["404", "200"],
          answer: ["A"],
          explanation: "404 Not Found，见 §15.5.5。",
        },
        {
          type: "多选题",
          stem: "哪些状态码属于成功响应？",
          options: ["200", "204", "404"],
          answer: ["A", "B"],
          explanation: "2xx 为成功响应，见 §15.3。",
        },
        {
          type: "判断题",
          stem: "HTTP 204 响应可以包含消息内容。",
          answer: ["错误"],
          explanation: "204 No Content 不包含内容，见 §15.3.5。",
        },
        {
          type: "填空题",
          stem: "HTTP OK 的状态码是 ____。",
          answer: ["200"],
          explanation: "见 §15.3.1。",
        },
        {
          type: "简答题",
          stem: "HTTP 401 与 403 有何区别？",
          answer: [
            "401 表示缺少有效认证凭据，403 表示服务器理解请求但拒绝执行。",
          ],
          explanation: "见 §15.5.2 与 §15.5.4。",
        },
      ].map((q) =>
        questionSchema.parse({
          options: [],
          tags: ["HTTP"],
          difficulty: "简单",
          ...q,
          explanation: q.explanation + " 来源：RFC 9110",
        }),
      );
      if (!registered) {
        await api("/auth/register", "POST", credentials);
        markRegistered(true);
      }
      const id =
        project ||
        (
          await api<{ id: string }>("/projects", "POST", {
            name: "HTTP 状态码",
            description:
              "原创练习 · https://www.rfc-editor.org/rfc/rfc9110#section-15",
          })
        ).id;
      keepProject(id);
      if (!seeded) {
        await api(`/projects/${id}/questions`, "POST", demoQuestions);
        markSeeded(true);
      }
      await useAuthStore.getState().load();
      if (!useAuthStore.getState().user) throw new Error("体验空间加载失败");
      navigate("/today");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  let submitLabel = "登录";
  if (isRegister) submitLabel = "创建账号";
  if (loading) submitLabel = isRegister ? "正在创建…" : "正在登录…";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.includes("@")) {
      setError("邮箱格式不对");
      return;
    }
    if (password.length < 8) {
      setError("密码至少 8 位");
      return;
    }
    if (isRegister && !name.trim()) {
      setError("请填写昵称");
      return;
    }
    if (isRegister && password !== confirm) {
      setError("两次密码不一致");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await useAuthStore.getState().login(mode, { email, password, name });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-enter flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16">
      <div className="flex w-full max-w-sm flex-col items-center">
        <Logo className="mb-5 h-14 w-14" />
        <h1 className="font-heading mb-10 text-xl font-semibold tracking-[-0.03em] text-foreground">
          CramFlow
        </h1>

        <form onSubmit={submit} className="w-full space-y-3.5">
          {isRegister && (
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="昵称"
              autoComplete="name"
              aria-label="昵称"
              className="h-11 rounded-lg border-border bg-transparent px-4 text-sm placeholder:text-muted-foreground"
            />
          )}

          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="邮箱"
            autoComplete="email"
            aria-label="邮箱"
            className="h-11 rounded-lg border-border bg-transparent px-4 text-sm placeholder:text-muted-foreground"
          />

          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="密码"
              autoComplete={isRegister ? "new-password" : "current-password"}
              aria-label="密码"
              className="h-11 rounded-lg border-border bg-transparent pr-11 pl-4 text-sm placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>

          {isRegister && (
            <Input
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="确认密码"
              autoComplete="new-password"
              aria-label="确认密码"
              className="h-11 rounded-lg border-border bg-transparent px-4 text-sm placeholder:text-muted-foreground"
            />
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3.5 py-2.5 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="mt-1 h-11 w-full rounded-lg text-sm"
            disabled={loading}
          >
            {submitLabel}
          </Button>
        </form>
        {!isRegister && (
          <Button
            className="mt-3 w-full"
            variant="outline"
            disabled={loading}
            onClick={demo}
          >
            体验示例题库（退出后无法找回）
          </Button>
        )}

        <p className="mt-7 text-center text-sm text-muted-foreground">
          {isRegister ? (
            <>
              已有账号？
              <Link
                to="/login"
                className="ml-1 font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
              >
                去登录
              </Link>
            </>
          ) : (
            <>
              还没有账号？
              <Link
                to="/register"
                className="ml-1 font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
              >
                注册
              </Link>
              <span className="mx-1.5 text-muted-foreground/60">·</span>
              <a
                href="#"
                className="font-medium text-muted-foreground hover:text-foreground"
              >
                了解更多
              </a>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
