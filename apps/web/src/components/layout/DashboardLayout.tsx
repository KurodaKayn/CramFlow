import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bot,
  CalendarRange,
  ChevronRight,
  Command,
  LayoutDashboard,
  LibraryBig,
  ListTodo,
  Menu,
  Search,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppStore, usePlan } from "@/model/store";
import { cn } from "@/lib/utils";

const navigation: { label: string; to: string; icon: LucideIcon }[] = [
  { label: "nav.dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "nav.today", to: "/today", icon: ListTodo },
  { label: "nav.plan", to: "/plan", icon: CalendarRange },
  { label: "nav.banks", to: "/banks", icon: LibraryBig },
  { label: "nav.assistant", to: "/assistant", icon: Bot },
];

function Brand() {
  return (
    <NavLink
      to="/dashboard"
      className="flex items-center gap-2.5 px-2 text-foreground"
    >
      <svg
        viewBox="0 0 100 100"
        className="size-6 text-[#0a0a0a] dark:text-[#f4f1eb]"
        aria-hidden="true"
      >
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            id="cramflow-loop"
            d="
            M42 32 V22
            C42 5 17 5 17 27
            C5 32 4 46 12 55
            C7 70 18 88 32 88
            C43 88 48 76 37 68
            C26 60 22 50 26 40"
          />
          <use href="#cramflow-loop" transform="rotate(180 50 50)" />
        </g>
        <circle cx="50" cy="50" r="8.75" fill="#f86322" />
      </svg>
      <span className="font-heading text-[16px] font-semibold tracking-[-0.035em]">
        CramFlow
      </span>
    </NavLink>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const pendingSync = useAppStore((state) => state.pendingSync);
  const { data: planDays } = usePlan();
  const todayCount = planDays?.[0]?.queue.length ?? 0;
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-4">
        <Brand />
      </div>
      <div className="px-3 pt-4">
        <div className="mb-2 px-3 text-[10px] font-medium text-muted-foreground">
          {t("nav.workspace")}
        </div>
        <nav className="space-y-1" aria-label={t("nav.mainNav")}>
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "group flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground",
                  isActive && "bg-sidebar-accent text-foreground",
                )
              }
            >
              <item.icon className="size-4" />
              <span>{t(item.label)}</span>
              {item.to === "/today" && todayCount > 0 && (
                <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                  {todayCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="mt-auto px-3 pb-4">
        {pendingSync > 0 && (
          <p
            role="status"
            className="mb-2 px-3 text-[11px] text-muted-foreground"
          >
            {t("common.syncPending", { n: pendingSync })}
          </p>
        )}
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "group flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground",
              isActive && "bg-sidebar-accent text-foreground",
            )
          }
        >
          <Settings className="size-4" />
          <span>{t("nav.settings")}</span>
        </NavLink>
      </div>
    </div>
  );
}

function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { t } = useTranslation();
  const banks = useAppStore((state) => state.banks);
  const actions = useMemo(
    () => [
      ...navigation.map((item) => ({
        label: t(item.label),
        to: item.to,
        icon: item.icon,
        group: t("nav.group.pages"),
      })),
      ...banks.map((bank) => ({
        label: bank.name,
        to: `/banks/${bank.id}`,
        icon: LibraryBig,
        group: t("nav.group.banks"),
      })),
    ],
    [banks, t],
  );
  const filtered = actions.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase()),
  );

  const run = (to: string) => {
    navigate(to);
    onOpenChange(false);
    setQuery("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[22%] max-w-xl translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 shadow-2xl"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{t("nav.commandPanel")}</DialogTitle>
          <DialogDescription>{t("nav.commandDesc")}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("nav.commandPlaceholder")}
            className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded-md border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>
        <div className="nice-scrollbar max-h-[360px] overflow-y-auto p-2">
          {filtered.length === 0 && (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {t("nav.noResults")}
            </div>
          )}
          {filtered.map((item) => (
            <button
              type="button"
              key={item.to}
              onClick={() => run(item.to)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <item.icon className="size-4" />
              </span>
              <span>{item.label}</span>
              <span className="ml-auto text-[10px] text-muted-foreground">
                {item.group}
              </span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const pageTitles: Record<string, string> = {
  "/dashboard": "nav.dashboard",
  "/today": "nav.today",
  "/plan": "nav.plan",
  "/banks": "nav.banks",
  "/assistant": "nav.assistant",
  "/settings": "nav.settings",
};

const bankSubPages: Record<string, string> = {
  questions: "breadcrumb.questions",
  import: "breadcrumb.import",
  mistakes: "breadcrumb.mistakes",
  confusables: "breadcrumb.confusables",
  practice: "breadcrumb.practice",
};

export function DashboardLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const theme = useAppStore((state) => state.theme);
  const fontScale = useAppStore((state) => state.fontScale);
  const reduceMotion = useAppStore((state) => state.reduceMotion);
  const banks = useAppStore((state) => state.banks);
  const bankId = location.pathname.match(/^\/banks\/([^/]+)/)?.[1];
  const subPage = location.pathname.match(/^\/banks\/[^/]+\/([^/]+)/)?.[1];
  const currentBank = banks.find((bank) => bank.id === bankId);
  let breadcrumbs: { label: string; to?: string }[] = [
    { label: t(pageTitles[location.pathname] ?? "CramFlow") },
  ];
  if (bankId) {
    breadcrumbs = [{ label: t("nav.banks"), to: "/banks" }];
    if (subPage) {
      breadcrumbs.push({
        label: currentBank?.name ?? t("nav.banks"),
        to: `/banks/${bankId}`,
      });
    }
    breadcrumbs.push({
      label: subPage
        ? t(bankSubPages[subPage] ?? "breadcrumb.projectDetail")
        : (currentBank?.name ?? t("breadcrumb.projectDetail")),
    });
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      root.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    };
    applyTheme();
    root.style.fontSize = `${16 * (fontScale / 100)}px`;
    root.classList.toggle("reduce-motion", reduceMotion);
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [theme, fontScale, reduceMotion]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={t("nav.closeNav")}
            className="absolute inset-0 bg-black/35 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[280px] bg-sidebar shadow-2xl">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(false)}
              className="absolute top-5 right-3 z-10"
              aria-label={t("nav.closeNav")}
            >
              <X />
            </Button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-h-screen lg:pl-[232px]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur-xl md:px-6 xl:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label={t("nav.openNav")}
          >
            <Menu />
          </Button>
          <nav
            aria-label={t("nav.breadcrumb")}
            className="hidden min-w-0 items-center gap-1.5 text-xs text-muted-foreground sm:flex"
          >
            {breadcrumbs.map((item, index) => (
              <span
                key={`${item.label}-${item.to ?? "current"}`}
                className="flex min-w-0 items-center gap-1.5"
              >
                {index > 0 && <ChevronRight className="size-3 shrink-0" />}
                {item.to ? (
                  <Link
                    to={item.to}
                    className="shrink-0 transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="truncate font-medium text-foreground">
                    {item.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="ml-auto flex h-8 w-full max-w-[240px] items-center gap-2 rounded-md border border-transparent bg-muted/60 px-3 text-xs text-muted-foreground transition-colors hover:border-border sm:w-auto sm:min-w-[210px]"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">{t("nav.searchOrJump")}</span>
            <span className="ml-auto hidden items-center gap-0.5 rounded-md border bg-background px-1.5 py-0.5 text-[10px] md:flex">
              <Command className="size-2.5" />K
            </span>
          </button>
        </header>
        <main className="mx-auto w-full max-w-[1600px] p-4 md:p-6 xl:p-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
