"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  FolderKanban,
  BarChart3,
  ClipboardCheck,
  Plus,
  ChevronsUpDown,
  Building2,
  UserRound,
  Settings,
  LogOut,
  RotateCcw,
} from "lucide-react";
import { TrexoLogo } from "@/components/brand/TrexoLogo";
import { Avatar } from "@/components/ui/Avatar";
import { Dropdown } from "@/components/ui/Dropdown";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { AddProjectModal, AddWorkspaceModal } from "@/components/project/ProjectModals";
import { useTrexo } from "@/lib/store";
import { useLogout } from "@/hooks/useLogout";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/app/dashboard", label: "Beranda", icon: Home, match: (p: string) => p === "/app/dashboard" },
  { href: "/app/projects", label: "Project", icon: FolderKanban, match: (p: string) => p.startsWith("/app/projects") || p.startsWith("/app/tasks") },
  { href: "/app/reviews", label: "Review", icon: ClipboardCheck, match: (p: string) => p.startsWith("/app/reviews") },
  { href: "/app/report", label: "Laporan", icon: BarChart3, match: (p: string) => p.startsWith("/app/report") },
];

/** Sidebar desktop (≥lg). Di HP navigasi memakai tab bar bawah + sheet Menu. */
export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const workspaces = useTrexo((s) => s.workspaces);
  const projects = useTrexo((s) => s.projects);
  const tasks = useTrexo((s) => s.tasks);
  const user = useTrexo((s) => s.user);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);
  const setActiveWorkspace = useTrexo((s) => s.setActiveWorkspace);
  const addWorkspace = useTrexo((s) => s.addWorkspace);
  const addProject = useTrexo((s) => s.addProject);
  const bootstrap = useTrexo((s) => s.bootstrap);
  const logout = useLogout();

  const [wsModal, setWsModal] = useState(false);
  const [projectModal, setProjectModal] = useState(false);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsProjects = projects.filter((p) => p.workspaceId === activeWorkspace?.id);

  return (
    <aside className="flex h-full w-[272px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      {/* Logo */}
      <div className="flex h-[68px] items-center gap-2.5 px-5">
        <TrexoLogo className="h-9 w-9" />
        <span className="text-xl font-extrabold tracking-tight text-foreground">Trexo</span>
      </div>

      {/* Workspace switcher */}
      <div className="px-3">
        <Dropdown
          align="left"
          className="w-full"
          trigger={
            <button
              type="button"
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-muted/70 px-3 py-2.5 text-left transition-colors hover:bg-muted"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-soft"
                style={{ backgroundColor: activeWorkspace?.color }}
              >
                {activeWorkspace?.type === "company" ? <Building2 className="h-[18px] w-[18px]" /> : <UserRound className="h-[18px] w-[18px]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-foreground">{activeWorkspace?.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {activeWorkspace?.type === "company" ? "Perusahaan" : "Pribadi"}
                </span>
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          }
          items={[
            ...workspaces.map((w) => ({
              label: w.name,
              icon: <span className="block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: w.color }} />,
              onClick: () => {
                setActiveWorkspace(w.id);
                router.push("/app/dashboard");
              },
            })),
            { label: "", divider: true } as never,
            { label: "Tambah workspace", icon: <Plus className="h-4 w-4" />, onClick: () => setWsModal(true) },
          ]}
        />
      </div>

      {/* Nav utama */}
      <nav className="mt-5 space-y-1 px-3" aria-label="Navigasi utama">
        {NAV_ITEMS.map((n) => {
          const active = n.match(pathname);
          const Icon = n.icon;
          return (
            <button
              key={n.href}
              onClick={() => router.push(n.href)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
                active
                  ? "bg-brand-600 text-white shadow-glow dark:bg-brand-500 dark:shadow-none"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 2} />
              {n.label}
            </button>
          );
        })}
      </nav>

      {/* Projects */}
      <div className="mt-6 flex min-h-0 flex-1 flex-col px-3">
        <div className="mb-1.5 flex items-center justify-between px-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Project</span>
          <button
            onClick={() => setProjectModal(true)}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Tambah project"
            title="Tambah project"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="scrollbar-thin -mr-1 flex-1 space-y-0.5 overflow-y-auto pr-1">
          {wsProjects.length === 0 && <p className="px-3 py-3 text-xs text-muted-foreground">Belum ada project.</p>}
          {wsProjects.map((p) => {
            const list = tasks.filter((t) => t.projectId === p.id);
            const open = list.filter((t) => t.status !== "done").length;
            const active = pathname === `/app/projects/${p.id}`;
            return (
              <button
                key={p.id}
                onClick={() => router.push(`/app/projects/${p.id}`)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm transition-colors",
                  active ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-sm leading-none"
                  style={{ backgroundColor: `${p.color}22` }}
                >
                  {p.icon}
                </span>
                <span className="min-w-0 flex-1 truncate text-left">{p.name}</span>
                {open > 0 && <span className="text-xs font-semibold tabular-nums text-muted-foreground">{open}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* User */}
      <div className="flex items-center gap-1 border-t border-sidebar-border p-3">
        <Dropdown
          align="left"
          dropUp
          className="min-w-0 flex-1"
          trigger={
            <button className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-muted">
              <Avatar name={user?.name ?? "User"} color={user?.avatarColor} size="sm" />
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-foreground">{user?.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
              </span>
            </button>
          }
          items={[
            { label: "Pengaturan", icon: <Settings className="h-4 w-4" />, onClick: () => router.push("/app/settings") },
            {
              label: "Muat ulang data",
              icon: <RotateCcw className="h-4 w-4" />,
              onClick: () => {
                useTrexo.setState({ bootstrapped: false });
                void bootstrap();
                router.replace("/app/dashboard");
              },
            },
            { label: "", divider: true } as never,
            { label: "Keluar", icon: <LogOut className="h-4 w-4" />, danger: true, onClick: logout },
          ]}
        />
        <ThemeToggle />
      </div>

      <AddWorkspaceModal
        open={wsModal}
        onClose={() => setWsModal(false)}
        onCreate={async (data) => {
          try {
            await addWorkspace(data);
            setWsModal(false);
            router.push("/app/dashboard");
          } catch (e) {
            console.error("[trexo] addWorkspace failed:", e);
          }
        }}
      />
      <AddProjectModal
        open={projectModal}
        onClose={() => setProjectModal(false)}
        onCreate={async (data) => {
          if (!activeWorkspace) return;
          try {
            const p = await addProject({ ...data, workspaceId: activeWorkspace.id });
            setProjectModal(false);
            router.push(`/app/projects/${p.id}`);
          } catch (e) {
            console.error("[trexo] addProject failed:", e);
          }
        }}
      />
    </aside>
  );
}
