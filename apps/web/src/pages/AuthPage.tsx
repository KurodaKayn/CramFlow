import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, FlaskConical } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import logoLight from "@/assets/cramflow-logo.svg";
import logoDark from "@/assets/cramflow-logo-dark.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/model/auth";
import { authSchema, zodErrorKey } from "@/lib/validation";

function Logo({ className = "h-14 w-14" }: { className?: string }) {
  return (
    <picture className={className}>
      <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
      <img src={logoLight} alt="CramFlow logo" className="h-full w-full" />
    </picture>
  );
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const busy = loading || testLoading;

  const startTest = async () => {
    setError("");
    setTestLoading(true);
    try {
      await useAuthStore.getState().startTestAccount();
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTestLoading(false);
    }
  };

  let submitLabel = t("auth.login");
  if (isRegister) submitLabel = t("auth.register");
  if (loading)
    submitLabel = isRegister ? t("auth.creating") : t("auth.loggingIn");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = authSchema(mode).safeParse({
      email,
      password,
      name,
      confirm,
    });
    if (!parsed.success) {
      setError(t(zodErrorKey(parsed.error)));
      return;
    }
    setError("");
    setLoading(true);
    try {
      await useAuthStore.getState().login(mode, {
        email: parsed.data.email,
        password: parsed.data.password,
        name: parsed.data.name,
      });
      navigate({ to: "/dashboard", replace: true });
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
              placeholder={t("auth.name")}
              autoComplete="name"
              aria-label={t("auth.name")}
              className="h-11 rounded-lg border-border bg-transparent px-4 text-sm placeholder:text-muted-foreground"
            />
          )}

          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("auth.email")}
            autoComplete="email"
            aria-label={t("auth.email")}
            className="h-11 rounded-lg border-border bg-transparent px-4 text-sm placeholder:text-muted-foreground"
          />

          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t("auth.password")}
              autoComplete={isRegister ? "new-password" : "current-password"}
              aria-label={t("auth.password")}
              className="h-11 rounded-lg border-border bg-transparent pr-11 pl-4 text-sm placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={
                showPassword ? t("auth.hidePassword") : t("auth.showPassword")
              }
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
              placeholder={t("auth.confirmPassword")}
              autoComplete="new-password"
              aria-label={t("auth.confirmPassword")}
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
            disabled={busy}
          >
            {submitLabel}
          </Button>
          {!isRegister && (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full rounded-lg text-sm"
                disabled={busy}
                onClick={() => void startTest()}
              >
                <FlaskConical />
                {testLoading ? t("auth.preparingTest") : t("auth.testAccount")}
              </Button>
              <p className="text-center text-[11px] leading-5 text-muted-foreground">
                {t("auth.testAccountHint")}
              </p>
            </>
          )}
        </form>
        <p className="mt-7 text-center text-sm text-muted-foreground">
          {isRegister ? (
            <>
              {t("auth.haveAccount")}
              <Link
                to="/login"
                className="ml-1 font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
              >
                {t("auth.goLogin")}
              </Link>
            </>
          ) : (
            <>
              {t("auth.noAccount")}
              <Link
                to="/register"
                className="ml-1 font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
              >
                {t("auth.goRegister")}
              </Link>
              <span className="mx-1.5 text-muted-foreground/60">·</span>
              <a
                href="#"
                className="font-medium text-muted-foreground hover:text-foreground"
              >
                {t("auth.learnMore")}
              </a>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
