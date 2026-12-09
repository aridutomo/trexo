"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, ChevronDown, FolderPlus, Plus, UserRound } from "lucide-react";
import { useTrexo } from "@/lib/store";
import { computeProgress, cn } from "@/lib/utils";
import { STATUS_ORDER, type TaskStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Dropdown } from "@/components/ui/Dropdown";
import { STATUS_TINT } from "@/components/task/StatusSheet";
import { AddProjectModal, AddWorkspaceModal } from "@/components/project/ProjectModals";

export default function ProjectsPage() {
  const router = useRouter();
  const workspaces = useTrexo((s) => s.workspaces);
  const projects = useTrexo((s) => s.projects);
  const tasks = useTrexo((s) => s.tasks);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);
  const setActiveWorkspace = useTrexo((s) => s.setActiveWorkspace);
  const addProject = useTrexo((s) => s.addProject);
  const addWorkspace = useTrexo((s) => s.addWorkspace);
  const [projectModal, setProjectModal] = useState(false);
  const [wsModal, setWsModal] = useState(false);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsProjects = useMemo(() => projects.filter((p) => p.workspaceId === ws?.id), [projects, ws?.id]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-8 lg:pt-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <Dropdown
          align="left"
          trigger={
            <button className="flex h-11 cursor-pointer items-center gap-2.5 rounded-full bg-card pl-1.5 pr-3.5 shadow-card transition-colors hover:bg-muted/60">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: ws?.color }}
                aria-hidden
              >
                {ws?.type === "company" ? <Building2 className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
              </span>
              <span className="max-w-[11rem] truncate text-sm font-bold text-foreground">{ws?.name}</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
            </button>
          }
          items={[
            ...workspaces.map((w) => ({
              label: w.name,
              icon: <span className="block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: w.color }} />,
              onClick: () => setActiveWorkspace(w.id),
            })),
            { label: "", divider: true } as never,
            { label: "Tambah workspace", icon: <Plus className="h-4 w-4" />, onClick: () => setWsModal(true) },
          ]}
        />
        <Button onClick={() => setProjectModal(true)}>
          <Plus className="h-4 w-4" /> Project
        </Button>
      </div>

      {wsProjects.length === 0 ? (
        <EmptyState
          icon={<FolderPlus className="h-6 w-6" />}
          title="Belum ada project"
          description="Project mengelompokkan task yang saling terkait — misalnya satu aplikasi atau satu klien."
          action={
            <Button onClick={() => setProjectModal(true)}>
              <Plus className="h-4 w-4" /> Buat project
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {wsProjects.map((p, i) => {
            const list = tasks.filter((t) => t.projectId === p.id);
            const counts = STATUS_ORDER.reduce(
              (acc, s) => ({ ...acc, [s]: list.filter((t) => t.status === s).length }),
              {} as Record<TaskStatus, number>
            );
            const pct = list.length ? Math.round(list.reduce((a, t) => a + computeProgress(t), 0) / list.length) : 0;
            return (
              <Link
                key={p.id}
                href={`/app/projects/${p.id}`}
                className="pressable animate-stagger-up rounded-3xl bg-card p-5 shadow-card hover:shadow-lift"
                style={{ animationDelay: `${i * 35}ms` }}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
                    style={{ backgroundColor: `${p.color}22` }}
                    aria-hidden
                  >
                    {p.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold text-foreground">{p.name}</span>
                    <span className="line-clamp-1 text-sm text-muted-foreground">
                      {p.description || `${list.length} task`}
                    </span>
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-foreground">{pct}%</span>
                </div>

                {/* Bar status bertumpuk */}
                <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  {list.length > 0 &&
                    STATUS_ORDER.map((s) =>
                      counts[s] ? (
                        <span key={s} className={cn("h-full", STATUS_TINT[s].solid)} style={{ width: `${(counts[s] / list.length) * 100}%` }} />
                      ) : null
                    )}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span><b className="text-foreground">{counts.todo + counts.in_progress}</b> berjalan</span>
                  <span><b className="text-foreground">{counts.review}</b> review</span>
                  <span><b className="text-foreground">{counts.done}</b> selesai</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <AddProjectModal
        open={projectModal}
        onClose={() => setProjectModal(false)}
        onCreate={async (data) => {
          if (!ws) return;
          try {
            const p = await addProject({ ...data, workspaceId: ws.id });
            setProjectModal(false);
            router.push(`/app/projects/${p.id}`);
          } catch (e) {
            console.error("[trexo] addProject failed:", e);
          }
        }}
      />
      <AddWorkspaceModal
        open={wsModal}
        onClose={() => setWsModal(false)}
        onCreate={async (data) => {
          try {
            await addWorkspace(data);
            setWsModal(false);
          } catch (e) {
            console.error("[trexo] addWorkspace failed:", e);
          }
        }}
      />
    </div>
  );
}
