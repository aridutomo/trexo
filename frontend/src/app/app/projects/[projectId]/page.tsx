"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Plus, List, Columns3, FolderKanban, ClipboardCheck, MoreHorizontal, Inbox } from "lucide-react";
import { useTrexo } from "@/lib/store";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Dropdown } from "@/components/ui/Dropdown";
import { ProgressRing } from "@/components/ui/Progress";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";
import { TaskListView } from "@/components/task/TaskListView";
import { AddTaskModal } from "@/components/task/AddTaskModal";
import { TaskCard } from "@/components/task/TaskCard";
import { STATUS_ICON, STATUS_TINT } from "@/components/task/StatusSheet";
import { RequestReviewModal } from "@/components/review/RequestReviewModal";
import { STATUS_META, STATUS_ORDER, PRIORITY_META, type TaskStatus } from "@/lib/types";
import { cn, computeProgress } from "@/lib/utils";

type View = "kanban" | "list";
type Filter = "active" | TaskStatus;

export default function ProjectPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;

  const projects = useTrexo((s) => s.projects);
  const tasks = useTrexo((s) => s.tasks);
  const comments = useTrexo((s) => s.comments);
  const setActiveProject = useTrexo((s) => s.setActiveProject);

  const project = projects.find((p) => p.id === projectId);
  const projectTasks = useMemo(() => tasks.filter((t) => t.projectId === projectId), [tasks, projectId]);

  const [view, setView] = useState<View>("kanban");
  const [filter, setFilter] = useState<Filter>("active");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>("todo");

  const counts = useMemo(
    () =>
      STATUS_ORDER.reduce(
        (acc, s) => ({ ...acc, [s]: projectTasks.filter((t) => t.status === s).length }),
        {} as Record<TaskStatus, number>
      ),
    [projectTasks]
  );

  // Daftar HP: urut status → prioritas → tenggat.
  const mobileList = useMemo(() => {
    const list = projectTasks.filter((t) => (filter === "active" ? t.status !== "done" : t.status === filter));
    return [...list].sort(
      (a, b) =>
        STATUS_META[a.status].order - STATUS_META[b.status].order ||
        PRIORITY_META[b.priority].value - PRIORITY_META[a.priority].value ||
        (a.dueDate ? +new Date(a.dueDate) : Infinity) - (b.dueDate ? +new Date(b.dueDate) : Infinity)
    );
  }, [projectTasks, filter]);

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl p-4 lg:p-8">
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="Project tidak ditemukan"
          description="Project mungkin telah dihapus atau kamu tidak punya akses."
          action={
            <Link href="/app/projects">
              <Button variant="outline">Lihat semua project</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const openAdd = (status: TaskStatus = "todo") => {
    setDefaultStatus(status);
    setActiveProject(project.id);
    setModalOpen(true);
  };

  const pct = projectTasks.length
    ? Math.round(projectTasks.reduce((a, t) => a + computeProgress(t), 0) / projectTasks.length)
    : 0;
  const activeCount = counts.todo + counts.in_progress + counts.review;

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "active", label: "Aktif", count: activeCount },
    ...STATUS_ORDER.map((s) => ({ value: s as Filter, label: STATUS_META[s].label, count: counts[s] })),
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-4 pt-4 lg:px-8 lg:pt-8">
      {/* Header project */}
      <section className="mb-5 rounded-[28px] bg-card p-5 shadow-card sm:p-6">
        <div className="flex items-start gap-4">
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] text-3xl"
            style={{ backgroundColor: `${project.color}22` }}
            aria-hidden
          >
            {project.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">{project.name}</h2>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
              {project.description || `${projectTasks.length} task · ${activeCount} aktif`}
            </p>
          </div>
          <ProgressRing value={pct} size={52} stroke={5} className="hidden sm:inline-flex" />
          {/* Aksi sekunder (HP) */}
          <Dropdown
            className="lg:hidden"
            trigger={
              <button
                className="-mr-1.5 -mt-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted active:bg-muted"
                aria-label="Aksi lain"
              >
                <MoreHorizontal className="h-5 w-5" />
              </button>
            }
            items={[
              { label: "Minta review", icon: <ClipboardCheck className="h-4 w-4" />, onClick: () => setReviewOpen(true) },
            ]}
          />
        </div>

        {/* Ringkasan status (desktop) */}
        <div className="mt-5 hidden grid-cols-4 gap-3 lg:grid">
          {STATUS_ORDER.map((s) => {
            const Icon = STATUS_ICON[s];
            return (
              <div key={s} className="flex items-center gap-3 rounded-2xl bg-muted/60 px-4 py-3">
                <Icon className={cn("h-5 w-5", STATUS_TINT[s].icon)} aria-hidden />
                <span className="text-sm font-medium text-muted-foreground">{STATUS_META[s].label}</span>
                <span className="ml-auto text-lg font-extrabold tabular-nums text-foreground">{counts[s]}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- HP / tablet: chip filter + kartu ---------- */}
      <div className="lg:hidden">
        <div
          className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4"
          role="tablist"
          aria-label="Filter status"
        >
          {filters.map((f) => {
            const on = filter === f.value;
            return (
              <button
                key={f.value}
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all duration-200",
                  on ? "bg-foreground text-background" : "bg-card text-muted-foreground shadow-soft"
                )}
              >
                {f.label}
                <span
                  className={cn(
                    "min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums",
                    on ? "bg-background/20 text-background" : "bg-muted text-muted-foreground"
                  )}
                >
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>

        {mobileList.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title={projectTasks.length === 0 ? "Project ini masih kosong" : "Tidak ada task di sini"}
            description={
              projectTasks.length === 0
                ? "Tambahkan task pertama untuk mulai mengelola pekerjaan."
                : "Coba pilih filter lain."
            }
            action={
              <Button onClick={() => openAdd(filter === "active" ? "todo" : filter)}>
                <Plus className="h-4 w-4" /> Tambah task
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {mobileList.map((t, i) => (
              <div key={t.id} className="animate-stagger-up" style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                <TaskCard task={t} commentCount={comments.filter((c) => c.taskId === t.id).length} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ---------- Desktop: kanban / tabel ---------- */}
      <div className="hidden lg:block">
        <div className="mb-4 flex items-center justify-between gap-3">
          <SegmentedControl
            aria-label="Tampilan"
            value={view}
            onChange={setView}
            options={[
              { value: "kanban", label: <><Columns3 className="h-4 w-4" /> Papan</> },
              { value: "list", label: <><List className="h-4 w-4" /> Tabel</> },
            ]}
          />
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setReviewOpen(true)}>
              <ClipboardCheck className="h-4 w-4" /> Minta review
            </Button>
            <Button onClick={() => openAdd()}>
              <Plus className="h-4 w-4" /> Tambah task
            </Button>
          </div>
        </div>
        {projectTasks.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" />}
            title="Project ini masih kosong"
            description="Tambahkan task pertama untuk mulai mengelola pekerjaan di project ini."
            action={<Button onClick={() => openAdd()}><Plus className="h-4 w-4" /> Buat task</Button>}
          />
        ) : view === "kanban" ? (
          <KanbanBoard tasks={projectTasks} onAdd={openAdd} />
        ) : (
          <TaskListView tasks={projectTasks} onAdd={() => openAdd()} />
        )}
      </div>

      <AddTaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        projectId={project.id}
        defaultStatus={defaultStatus}
      />
      <RequestReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        projectId={project.id}
        projectName={project.name}
        tasks={projectTasks}
      />
    </div>
  );
}
