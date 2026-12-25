import { useEffect } from "react";
import { useAuthStore } from "@/model/auth";
import { useAppStore } from "@/model/store";
import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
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
import {
  bankSearch,
  questionSearch,
  textSearch,
  memorySearch,
} from "@/features/banks";
import { TodayPage } from "@/pages/TodayPage";
import { PracticePage, practiceSearch } from "@/features/practice";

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
  return <RouterProvider router={router} />;
}

const home = () => <Navigate to="/dashboard" replace />;
const root = createRootRoute({ notFoundComponent: home });
const guest = createRoute({
  getParentRoute: () => root,
  id: "guest",
  component: GuestOnly,
});
const auth = createRoute({
  getParentRoute: () => root,
  id: "auth",
  component: RequireAuth,
});
const layout = createRoute({
  getParentRoute: () => auth,
  id: "layout",
  component: DashboardLayout,
});
const bank = createRoute({
  getParentRoute: () => layout,
  path: "banks/$bankId",
  component: BankLayout,
});

export const routeTree = root.addChildren([
  guest.addChildren([
    createRoute({
      getParentRoute: () => guest,
      path: "login",
      component: () => <AuthPage mode="login" />,
    }),
    createRoute({
      getParentRoute: () => guest,
      path: "register",
      component: () => <AuthPage mode="register" />,
    }),
  ]),
  auth.addChildren([
    layout.addChildren([
      createRoute({ getParentRoute: () => layout, path: "/", component: home }),
      createRoute({
        getParentRoute: () => layout,
        path: "dashboard",
        component: DashboardPage,
        validateSearch: ({ range }): { range?: number } => ({
          range: range === 30 ? 30 : undefined,
        }),
      }),
      createRoute({
        getParentRoute: () => layout,
        path: "today",
        component: TodayPage,
      }),
      createRoute({
        getParentRoute: () => layout,
        path: "today/$bankId/$sessionId",
        validateSearch: practiceSearch,
        component: () => <PracticePage source="today" />,
      }),
      createRoute({
        getParentRoute: () => layout,
        path: "plan",
        component: PlanPage,
      }),
      createRoute({
        getParentRoute: () => layout,
        path: "banks",
        component: BanksPage,
        validateSearch: bankSearch,
      }),
      bank.addChildren([
        createRoute({
          getParentRoute: () => bank,
          path: "/",
          component: BankOverviewPage,
          validateSearch: memorySearch,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "questions",
          component: QuestionsPage,
          validateSearch: questionSearch,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "import",
          component: () => <ImportPage mode="static" />,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "import/ai",
          component: () => <ImportPage mode="ai" />,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "mistakes",
          component: MistakesPage,
          validateSearch: textSearch,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "confusables",
          component: ConfusablesPage,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "practice",
          component: ProjectPracticePage,
          validateSearch: practiceSearch,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "practice/$sessionId",
          validateSearch: practiceSearch,
          component: () => <PracticePage source="practice" />,
        }),
        createRoute({
          getParentRoute: () => bank,
          path: "confusables/$sessionId",
          validateSearch: practiceSearch,
          component: () => <PracticePage source="confusables" />,
        }),
      ]),
      createRoute({
        getParentRoute: () => layout,
        path: "assistant",
        component: AssistantPage,
        validateSearch: ({
          question,
          chat,
        }): { question?: string; chat?: string } => ({
          question: typeof question === "string" ? question : undefined,
          chat: typeof chat === "string" ? chat : undefined,
        }),
      }),
      createRoute({
        getParentRoute: () => layout,
        path: "settings",
        component: SettingsPage,
      }),
    ]),
  ]),
]);
const router = createRouter({ routeTree, notFoundMode: "root" });
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
