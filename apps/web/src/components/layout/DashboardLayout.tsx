import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bot,
  CalendarRange,
  Command,
  LayoutDashboard,
  LibraryBig,
  ListTodo,
  Menu,
  Plus,
  Search,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Command as CommandRoot,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAppStore, usePlan } from "@/model/store";
import { useAssistantStore } from "@/model/assistant";
import { cn } from "@/lib/utils";

const navigation: {
  label: string;
  to: "/dashboard" | "/today" | "/banks" | "/plan" | "/assistant";
  icon: LucideIcon;
}[] = [
  { label: "nav.dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "nav.today", to: "/today", icon: ListTodo },
  { label: "nav.plan", to: "/plan", icon: CalendarRange },
  { label: "nav.banks", to: "/banks", icon: LibraryBig },
  { label: "nav.assistant", to: "/assistant", icon: Bot },
];

function Brand() {
  return (
    <Link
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
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const owner = useAppStore((state) => state.owner);
  const pendingSync = useAppStore((state) => state.pendingSync);
  const { data: planDays } = usePlan();
  const todayCount = planDays?.[0]?.queue.length ?? 0;
  const sessions = useAssistantStore((state) => state.sessions);
  const activeId = useAssistantStore((state) => state.activeId);
  const loadSessions = useAssistantStore((state) => state.load);
  const createSession = useAssistantStore((state) => state.create);
  const removeSession = useAssistantStore((state) => state.remove);
  const onAssistant = location.pathname === "/assistant";

  useEffect(() => {
    if (onAssistant && owner) loadSessions(owner);
  }, [onAssistant, owner, loadSessions]);

  function startNewSession() {
    const current = sessions.find((session) => session.id === activeId);
    openSession(
      !current || current.messages.length > 0 || current.questionId
        ? createSession()
        : current.id,
    );
  }

  function openSession(id: string) {
    void navigate({ to: "/assistant", search: { chat: id } });
    onNavigate?.();
  }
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
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ includeSearch: false }}
              onClick={onNavigate}
              className="group flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground"
              activeProps={{ className: "bg-sidebar-accent text-foreground" }}
            >
              <item.icon className="size-4" />
              <span>{t(item.label)}</span>
              {item.to === "/today" && todayCount > 0 && (
                <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                  {todayCount}
                </span>
              )}
            </Link>
          ))}
        </nav>
        {onAssistant && (
          <div className="mt-4 border-t border-sidebar-border pt-3">
            <div className="mb-1 flex items-center justify-between px-3">
              <span className="text-[10px] font-medium text-muted-foreground">
                {t("assistant.sessions")}
              </span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      aria-label={t("assistant.newChat")}
                      onClick={startNewSession}
                      className="flex size-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground"
                    />
                  }
                >
                  <Plus className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>{t("assistant.newChat")}</TooltipContent>
              </Tooltip>
            </div>
            <div className="nice-scrollbar max-h-[40vh] space-y-0.5 overflow-y-auto">
              {sessions.map((session) => (
                <div key={session.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => openSession(session.id)}
                    className={cn(
                      "flex h-8 w-full min-w-0 items-center rounded-md px-3 pr-8 text-left text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground",
                      session.id === activeId &&
                        "bg-sidebar-accent text-foreground",
                    )}
                  >
                    <span className="truncate">
                      {session.title || t("assistant.newChat")}
                    </span>
                  </button>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-label={t("assistant.deleteSession")}
                          onClick={() => removeSession(session.id)}
                          className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-sidebar-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 any-pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100"
                        />
                      }
                    >
                      <X className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent>
                      {t("assistant.deleteSession")}
                    </TooltipContent>
                  </Tooltip>
                </div>
              ))}
            </div>
          </div>
        )}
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
        <Link
          to="/settings"
          onClick={onNavigate}
          className="group flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground"
          activeProps={{ className: "bg-sidebar-accent text-foreground" }}
        >
          <Settings className="size-4" />
          <span>{t("nav.settings")}</span>
        </Link>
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
  const navigate = useNavigate();
  const { t } = useTranslation();
  const banks = useAppStore((state) => state.banks);

  const run = (to: (typeof navigation)[number]["to"]) => {
    void navigate({ to });
    onOpenChange(false);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("nav.commandPanel")}
      description={t("nav.commandDesc")}
      className="max-w-xl"
    >
      <CommandRoot>
        <CommandInput placeholder={t("nav.commandPlaceholder")} />
        <CommandList className="max-h-[360px]">
          <CommandEmpty>{t("nav.noResults")}</CommandEmpty>
          <CommandGroup heading={t("nav.group.pages")}>
            {navigation.map((item) => (
              <CommandItem key={item.to} onSelect={() => run(item.to)}>
                <item.icon />
                <span>{t(item.label)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading={t("nav.group.banks")}>
            {banks.map((bank) => (
              <CommandItem
                key={bank.id}
                onSelect={() => {
                  void navigate({
                    to: "/banks/$bankId",
                    params: { bankId: bank.id },
                  });
                  onOpenChange(false);
                }}
              >
                <LibraryBig />
                <span>{bank.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandRoot>
    </CommandDialog>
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
  const isAiImport = /^\/banks\/[^/]+\/import\/ai\/?$/.test(location.pathname);
  const currentBank = banks.find((bank) => bank.id === bankId);
  let breadcrumbs: { label: string; to?: "/banks" | "/banks/$bankId" }[] = [
    {
      label: t(
        location.pathname.startsWith("/today/")
          ? "nav.today"
          : (pageTitles[location.pathname] ?? "CramFlow"),
      ),
    },
  ];
  if (bankId) {
    breadcrumbs = [{ label: t("nav.banks"), to: "/banks" }];
    if (subPage) {
      breadcrumbs.push({
        label: currentBank?.name ?? t("nav.banks"),
        to: "/banks/$bankId",
      });
    }
    breadcrumbs.push({
      label: subPage
        ? t(
            isAiImport
              ? "breadcrumb.aiImport"
              : (bankSubPages[subPage] ?? "breadcrumb.projectDetail"),
          )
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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[216px] border-r border-sidebar-border bg-sidebar lg:block">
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

      <div className="min-h-screen lg:pl-[216px]">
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
          <Breadcrumb
            aria-label={t("nav.breadcrumb")}
            className="hidden min-w-0 sm:block"
          >
            <BreadcrumbList className="flex-nowrap gap-1.5 text-xs">
              {breadcrumbs.map((item, index) => (
                <span
                  key={`${item.label}-${item.to ?? "current"}`}
                  className="flex min-w-0 items-center gap-1.5"
                >
                  {index > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {item.to ? (
                      <BreadcrumbLink
                        render={
                          item.to === "/banks/$bankId" && bankId ? (
                            <Link to={item.to} params={{ bankId }} />
                          ) : (
                            <Link to="/banks" />
                          )
                        }
                        className="shrink-0"
                      >
                        {item.label}
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="truncate font-medium">
                        {item.label}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </span>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label={t("nav.searchOrJump")}
            className="ml-auto flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground sm:min-w-[190px] sm:bg-muted/30"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">{t("nav.searchOrJump")}</span>
            <span className="ml-auto hidden items-center gap-0.5 rounded-md border bg-background px-1.5 py-0.5 text-[10px] md:flex">
              <Command className="size-2.5" />K
            </span>
          </button>
        </header>
        <main className="mx-auto w-full max-w-[1440px] p-4 md:p-6 xl:p-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
