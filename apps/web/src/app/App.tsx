import { useEffect } from "react";
import { useAuthStore } from "@/model/auth";
import { useAppStore } from "@/model/store";
import { Navigate, Route, Routes, Outlet } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { AssistantPage } from "@/pages/AssistantPage";
import { AuthPage } from "@/pages/AuthPage";
import { BankLayout } from "@/pages/banks/BankLayout";
import { BankOverviewPage } from "@/pages/banks/BankOverviewPage";
import { BanksPage } from "@/pages/banks/BanksPage";
import { ConfusablesPage } from "@/pages/banks/ConfusablesPage";
import { ImportPage } from "@/pages/banks/ImportPage";
import { MistakesPage } from "@/pages/banks/MistakesPage";
import { ProjectPracticePage } from "@/pages/banks/ProjectPracticePage";
import { QuestionsPage } from "@/pages/banks/QuestionsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { PlanPage } from "@/pages/PlanPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { TodayPage } from "@/pages/TodayPage";

function RequireAuth() {
  const user = useAuthStore((state) => state.user);
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function GuestOnly() {
  const user = useAuthStore((state) => state.user);
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

export default function App() {
  const ready = useAuthStore((state) => state.ready);
  const theme = useAppStore((state) => state.theme);
  const fontScale = useAppStore((state) => state.fontScale);
  const reduceMotion = useAppStore((state) => state.reduceMotion);

  // 在 DashboardLayout 之前就应用主题，确保加载 spinner 也用正确的颜色
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      root.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    };
    apply();
    root.style.fontSize = `${16 * (fontScale / 100)}px`;
    root.classList.toggle("reduce-motion", reduceMotion);
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, fontScale, reduceMotion]);

  useEffect(() => {
    void useAuthStore.getState().load();
  }, []);
  if (!ready)
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <LoadingSpinner size="lg" showLabel />
      </div>
    );
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/banks" element={<BanksPage />} />
          <Route path="/banks/:bankId" element={<BankLayout />}>
            <Route index element={<BankOverviewPage />} />
            <Route path="questions" element={<QuestionsPage />} />
            <Route path="import" element={<ImportPage />} />
            <Route path="mistakes" element={<MistakesPage />} />
            <Route path="confusables" element={<ConfusablesPage />} />
            <Route path="practice" element={<ProjectPracticePage />} />
          </Route>
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
