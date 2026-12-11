import { Navigate, Route, Routes } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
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

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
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
    </Routes>
  );
}
