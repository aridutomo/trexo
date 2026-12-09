"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Layers,
  PartyPopper,
  Plus,
} from "lucide-react";
import { useTrexo } from "@/lib/store";
import { computeProgress, formatDate, formatRelative, isOverdue, cn } from "@/lib/utils";
import type { TaskDifficulty, TaskStatus } from "@/lib/types";
import { StatusDoughnut } from "@/components/dashboard/StatusDoughnut";
import { DifficultyBar } from "@/components/dashboard/DifficultyBar";
import { ProgressRing, Progress } from "@/components/ui/Progress";
import { SectionTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { TaskCard } from "@/components/task/TaskCard";
import { StatusPill } from "@/components/task/StatusSheet";

const DAY = 24 * 60 * 60 * 1000;

function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export default function DashboardPage() {
  const user = useTrexo((s) => s.user);
  const tasks = useTrexo((s) => s.tasks);
  const projects = useTrexo((s) => s.projects);
  const workspaces = useTrexo((s) => s.workspaces);
  const comments = useTrexo((s) => s.comments);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);

  const wsProjects = useMemo(() => projects.filter((p) => p.workspaceId === activeWorkspaceId), [projects, activeWorkspaceId]);
  const wsProjectIds = useMemo(() => new Set(wsProjects.map((p) => p.id)), [wsProjects]);
  const wsTasks = useMemo(() => tasks.filter((t) => wsProjectIds.has(t.projectId)), [tasks, wsProjectIds]);
  const projectOf = (id: string) => projects.find((p) => p.id === id);

  const byStatus = useMemo(() => {
    const acc: Record<TaskStatus, number> = { todo: 0, in_progress: 0, review: 0, done: 0 };
    wsTasks.forEach((t) => (acc[t.status] += 1));
    return acc;
  }, [wsTasks]);

  const byDifficulty = useMemo(() => {
    const acc: Record<TaskDifficulty, number> = { easy: 0, medium: 0, hard: 0 };
    wsTasks.forEach((t) => (acc[t.difficulty] += 1));
    return acc;
  }, [wsTasks]);

  const overall = wsTasks.length ? Math.round(wsTasks.reduce((a, t) => a + computeProgress(t), 0) / wsTasks.length) : 0;
  const active = byStatus.todo + byStatus.in_progress + byStatus.review;
  const overdueCount = wsTasks.filter((t) => isOverdue(t)).length;

  // Fokus: terlambat + jatuh tempo ≤3 hari, lalu task urgent/high yang sedang jalan.
  const focus = useMemo(() => {
    const now = Date.now();
    const due = wsTasks
      .filter((t) => t.status !== "done" && t.dueDate && +new Date(t.dueDate) < now + 3 * DAY)
      .sort((a, b) => +new Date(a.dueDate!) - +new Date(b.dueDate!));
    const ids = new Set(due.map((t) => t.id));
    const hot = wsTasks.filter(
      (t) => !ids.has(t.id) && t.status !== "done" && (t.priority === "urgent" || t.priority === "high")
    );
    return [...due, ...hot].slice(0, 6);
  }, [wsTasks]);

  const recent = useMemo(
    () => [...wsTasks].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)).slice(0, 5),
    [wsTasks]
  );

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const firstName = user?.name?.split(" ")[0] ?? "Kawan";

  const stats = [
    { label: "Aktif", value: active, icon: Layers, tint: "bg-brand-500/10 text-brand-600 dark:text-brand-300" },
    { label: "Review", value: byStatus.review, icon: CircleDot, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
    { label: "Terlambat", value: overdueCount, icon: AlarmClock, tint: "bg-rose-500/10 text-rose-600 dark:text-rose-300" },
    { label: "Selesai", value: byStatus.done, icon: CheckCircle2, tint: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 pt-4 lg:px-8 lg:pt-8">
      <div className="grid gap-7 lg:grid-cols-12">
        {/* Kolom utama */}
        <div className="space-y-7 lg:col-span-8">
          {/* Hero */}
          <section
            className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-500 via-brand-600 to-indigo-700 p-5 text-white shadow-glow sm:p-7"
            aria-label="Ringkasan"
          >
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-indigo-300/20 blur-3xl" aria-hidden />
            <div className="relative flex items-center gap-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white/80">{formatDate(new Date(), "EEEE, d MMMM")}</p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {greeting()}, {firstName}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/85">
                  {active === 0
                    ? "Tidak ada task aktif. Saatnya mulai sesuatu yang baru."
                    : <>Ada <b className="text-white">{active} task aktif</b>{overdueCount > 0 && <>, <b className="text-white">{overdueCount} terlambat</b></>}.</>}
                </p>
                {activeWorkspace && (
                  <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeWorkspace.color }} aria-hidden />
                    {activeWorkspace.name}
                  </span>
                )}
              </div>
              <ProgressRing
                value={overall}
                size={96}
                stroke={9}
                trackClassName="stroke-white/20"
                barClassName="stroke-white"
              >
                <span className="text-center leading-none">
                  <span className="block text-xl font-extrabold tabular-nums">{overall}%</span>
                  <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wide text-white/75">progress</span>
                </span>
              </ProgressRing>
            </div>
          </section>

          {/* Statistik cepat */}
          <section aria-label="Statistik" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s, i) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="animate-stagger-up rounded-3xl bg-card p-4 shadow-card"
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", s.tint)} aria-hidden>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <p className="mt-3 text-2xl font-extrabold tabular-nums leading-none text-foreground">{s.value}</p>
                  <p className="mt-1 text-[13px] font-medium text-muted-foreground">{s.label}</p>
                </div>
              );
            })}
          </section>

          {/* Fokus */}
          <section>
            <SectionTitle>Fokus sekarang</SectionTitle>
            {focus.length === 0 ? (
              <EmptyState
                icon={<PartyPopper className="h-6 w-6" />}
                title={wsTasks.length ? "Semua aman" : "Belum ada task"}
                description={
                  wsTasks.length
                    ? "Tidak ada task yang mepet tenggat atau berprioritas tinggi."
                    : "Buat project lalu tambahkan task pertamamu."
                }
                action={
                  !wsTasks.length ? (
                    <Link href="/app/projects">
                      <Button>
                        <Plus className="h-4 w-4" /> Mulai
                      </Button>
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {focus.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    project={projectOf(t.projectId)}
                    commentCount={comments.filter((c) => c.taskId === t.id).length}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Baru diperbarui */}
          {recent.length > 0 && (
            <section>
              <SectionTitle>Baru diperbarui</SectionTitle>
              <div className="overflow-hidden rounded-3xl bg-card shadow-card">
                <ul className="divide-y divide-border/70">
                  {recent.map((t) => {
                    const p = projectOf(t.projectId);
                    return (
                      <li key={t.id}>
                        <Link
                          href={`/app/tasks/${t.id}`}
                          className="flex min-h-[64px] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 active:bg-muted"
                        >
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg"
                            style={{ backgroundColor: `${p?.color ?? "#64748b"}1f` }}
                            aria-hidden
                          >
                            {p?.icon ?? "📁"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold text-foreground">{t.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {p?.name} · {formatRelative(t.updatedAt)}
                            </span>
                          </span>
                          <StatusPill status={t.status} className="hidden sm:inline-flex" />
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 sm:hidden" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          )}
        </div>

        {/* Kolom samping */}
        <div className="space-y-7 lg:col-span-4">
          <section>
            <SectionTitle
              action={
                <Link
                  href="/app/projects"
                  className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-brand-600 transition-colors hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
                >
                  Semua <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              Project
            </SectionTitle>
            {wsProjects.length === 0 ? (
              <EmptyState title="Belum ada project" description="Project mengelompokkan task-task terkait." />
            ) : (
              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
                {wsProjects.map((p) => {
                  const list = wsTasks.filter((t) => t.projectId === p.id);
                  const pct = list.length ? Math.round(list.reduce((a, t) => a + computeProgress(t), 0) / list.length) : 0;
                  const open = list.filter((t) => t.status !== "done").length;
                  return (
                    <Link
                      key={p.id}
                      href={`/app/projects/${p.id}`}
                      className="pressable w-[72%] shrink-0 snap-start rounded-3xl bg-card p-4 shadow-card sm:w-[44%] lg:w-full"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
                          style={{ backgroundColor: `${p.color}22` }}
                          aria-hidden
                        >
                          {p.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-bold text-foreground">{p.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {open} aktif · {list.length} total
                          </span>
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-2.5">
                        <Progress value={pct} size="sm" className="flex-1" barClassName="bg-brand-500" />
                        <span className="text-xs font-bold tabular-nums text-foreground">{pct}%</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <SectionTitle>Statistik</SectionTitle>
            <StatusDoughnut counts={byStatus} />
            <DifficultyBar counts={byDifficulty} />
          </section>
        </div>
      </div>
    </div>
  );
}
