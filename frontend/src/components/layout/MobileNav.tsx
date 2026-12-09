"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Home, FolderKanban, ClipboardCheck, Menu, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTrexo } from "@/lib/store";
import { AddTaskModal } from "@/components/task/AddTaskModal";

/**
 * Tab bar bawah (HP): 4 tujuan utama + tombol tambah task di tengah.
 * Melayang (floating) dengan efek kaca, aman untuk home-indicator.
 */
export function MobileNav({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const projects = useTrexo((s) => s.projects);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);
  const [addOpen, setAddOpen] = useState(false);

  // Project default untuk tombol +: project yang sedang dibuka, kalau tidak ada
  // project pertama di workspace aktif (bisa diganti di form).
  const currentProjectId = pathname.match(/^\/app\/projects\/([^/]+)/)?.[1];
  const wsProjects = projects.filter((p) => p.workspaceId === activeWorkspaceId);
  const defaultProject = wsProjects.find((p) => p.id === currentProjectId) ?? wsProjects[0];

  const tabs = [
    { key: "home", label: "Beranda", icon: Home, href: "/app/dashboard", active: pathname === "/app/dashboard" },
    {
      key: "projects",
      label: "Project",
      icon: FolderKanban,
      href: "/app/projects",
      active: pathname.startsWith("/app/projects") || pathname.startsWith("/app/tasks"),
    },
    { key: "add" },
    { key: "reviews", label: "Review", icon: ClipboardCheck, href: "/app/reviews", active: pathname.startsWith("/app/reviews") },
    {
      key: "menu",
      label: "Menu",
      icon: Menu,
      active: pathname.startsWith("/app/settings") || pathname.startsWith("/app/report"),
    },
  ] as const;

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 px-3 mb-safe lg:hidden"
      >
        <div className="glass mx-auto flex h-[66px] max-w-md items-center justify-around rounded-[26px] px-1.5 shadow-float ring-1 ring-black/5 dark:ring-white/10">
          {tabs.map((tab) => {
            if (tab.key === "add") {
              return (
                <button
                  key="add"
                  onClick={() => (defaultProject ? setAddOpen(true) : router.push("/app/projects"))}
                  aria-label="Tambah task"
                  className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-[18px] bg-brand-600 text-white shadow-glow transition-transform duration-200 ease-out active:scale-90 dark:bg-brand-500"
                >
                  <Plus className="h-6 w-6" strokeWidth={2.6} />
                </button>
              );
            }
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => ("href" in tab ? router.push(tab.href) : onMenu())}
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "flex h-14 min-w-[60px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:bg-muted/60",
                  tab.active ? "text-brand-600 dark:text-brand-400" : "text-muted-foreground"
                )}
              >
                <Icon className={cn("h-[22px] w-[22px] transition-transform duration-200", tab.active && "scale-110")} strokeWidth={tab.active ? 2.4 : 1.9} />
                <span className={cn("text-[11px] leading-none", tab.active ? "font-bold" : "font-medium")}>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {defaultProject && (
        <AddTaskModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          projectId={defaultProject.id}
          allowProjectChange
          onCreate={(id) => router.push(`/app/tasks/${id}`)}
        />
      )}
    </>
  );
}
