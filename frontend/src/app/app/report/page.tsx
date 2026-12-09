"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, Printer, Filter, RotateCcw, BarChart3, ChevronDown, CheckCircle2, Loader, TrendingUp } from "lucide-react";
import { useTrexo } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard } from "@/components/dashboard/StatCard";
import { StatusDoughnut } from "@/components/dashboard/StatusDoughnut";
import { DifficultyBar } from "@/components/dashboard/DifficultyBar";
import { DifficultyBadge, SourceBadge, StatusBadge } from "@/components/task/badges";
import { Progress, ProgressRing } from "@/components/ui/Progress";
import { fieldBase, labelBase } from "@/components/ui/Input";
import { exportTasksToExcel, buildSummary } from "@/lib/export";
import { type TaskDifficulty, type TaskSource, type TaskStatus } from "@/lib/types";
import { computeProgress, formatDate } from "@/lib/utils";

type AnyFilter = "all";

export default function ReportPage() {
  const tasks = useTrexo((s) => s.tasks);
  const projects = useTrexo((s) => s.projects);
  const workspaces = useTrexo((s) => s.workspaces);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [projectId, setProjectId] = useState<string>("all");
  const [status, setStatus] = useState<TaskStatus | AnyFilter>("all");
  const [difficulty, setDifficulty] = useState<TaskDifficulty | AnyFilter>("all");
  const [source, setSource] = useState<TaskSource | AnyFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const wsProjects = projects.filter((p) => p.workspaceId === activeWorkspaceId);

  const projectOptions = [
    { value: "all", label: "Semua Project" },
    ...wsProjects.map((p) => ({ value: p.id, label: `${p.icon} ${p.name}` })),
  ];

  const filtered = useMemo(() => {
    const wsProjectIds = new Set(wsProjects.map((p) => p.id));
    const from = dateFrom ? +new Date(dateFrom) : null;
    const to = dateTo ? +new Date(dateTo + "T23:59:59") : null;
    return tasks.filter((t) => {
      if (!wsProjectIds.has(t.projectId)) return false;
      if (projectId !== "all" && t.projectId !== projectId) return false;
      if (status !== "all" && t.status !== status) return false;
      if (difficulty !== "all" && t.difficulty !== difficulty) return false;
      if (source !== "all" && t.source !== source) return false;
      const created = +new Date(t.createdAt);
      if (from && created < from) return false;
      if (to && created > to) return false;
      return true;
    });
  }, [tasks, wsProjects, projectId, status, difficulty, source, dateFrom, dateTo]);

  const summary = useMemo(() => buildSummary(filtered), [filtered]);

  const reset = () => {
    setProjectId("all");
    setStatus("all");
    setDifficulty("all");
    setSource("all");
    setDateFrom("");
    setDateTo("");
  };

  const wsName = workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? "Workspace";
  const projectName = projectId === "all" ? wsName : wsProjects.find((p) => p.id === projectId)?.name ?? "";

  const handleExport = () => {
    exportTasksToExcel({ tasks: filtered, projectName });
  };

  const hasFilters =
    projectId !== "all" || status !== "all" || difficulty !== "all" || source !== "all" || dateFrom || dateTo;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 pt-4 lg:space-y-6 lg:px-8 lg:pt-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="px-1 text-sm text-muted-foreground">
          Rekap task di workspace <span className="font-semibold text-foreground">{wsName}</span>.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Cetak / PDF
          </Button>
          <Button onClick={handleExport} disabled={filtered.length === 0}>
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="flex items-center gap-2 pb-4">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className="-m-2 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl p-2 lg:pointer-events-none"
          >
            <Filter className="h-4 w-4 text-muted-foreground" aria-hidden />
            <span className="text-[15px] font-bold text-foreground">Filter</span>
            {hasFilters && <span className="h-2 w-2 rounded-full bg-brand-500" aria-label="Filter aktif" />}
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform lg:hidden ${filtersOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {hasFilters && (
            <button
              onClick={reset}
              className="ml-auto inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </CardHeader>
        <CardBody className={`pt-0 ${filtersOpen ? "" : "hidden lg:block"}`}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Select
              label="Project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              options={projectOptions}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus | AnyFilter)}
              options={[
                { value: "all", label: "Semua" },
                { value: "todo", label: "To Do" },
                { value: "in_progress", label: "In Progress" },
                { value: "review", label: "Review" },
                { value: "done", label: "Done" },
              ]}
            />
            <Select
              label="Kesulitan"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as TaskDifficulty | AnyFilter)}
              options={[
                { value: "all", label: "Semua" },
                { value: "easy", label: "Mudah" },
                { value: "medium", label: "Medium" },
                { value: "hard", label: "Susah" },
              ]}
            />
            <Select
              label="Sumber Ide"
              value={source}
              onChange={(e) => setSource(e.target.value as TaskSource | AnyFilter)}
              options={[
                { value: "all", label: "Semua" },
                { value: "own_idea", label: "Ide Sendiri" },
                { value: "user_request", label: "Permintaan User" },
              ]}
            />
            <div>
              <label className={labelBase} htmlFor="r-from">Dari tanggal</label>
              <input
                id="r-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={`${fieldBase} h-12 cursor-pointer px-3.5 [color-scheme:light] dark:[color-scheme:dark] sm:h-11`}
              />
            </div>
            <div>
              <label className={labelBase} htmlFor="r-to">Sampai tanggal</label>
              <input
                id="r-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={`${fieldBase} h-12 cursor-pointer px-3.5 [color-scheme:light] dark:[color-scheme:dark] sm:h-11`}
              />
            </div>
          </div>
        </CardBody>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="Tidak ada data"
          description="Tidak ada task yang cocok dengan filter yang dipilih."
        />
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Total Task" value={summary.total} icon={<BarChart3 className="h-5 w-5" />} tone="brand" />
            <StatCard label="Selesai" value={summary.doneCount} hint={`${Math.round((summary.doneCount / summary.total) * 100)}% selesai`} icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald" />
            <StatCard label="Dalam Proses" value={summary.byStatus.in_progress + summary.byStatus.review} icon={<Loader className="h-5 w-5" />} tone="amber" />
            <StatCard label="Progress Rata-rata" value={`${summary.overallProgress}%`} icon={<TrendingUp className="h-5 w-5" />} tone="sky" />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <StatusDoughnut counts={summary.byStatus} />
            <DifficultyBar counts={summary.byDifficulty} />
          </div>

          {/* HTML preview table */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-foreground">Rekapitulasi</h3>
                <p className="text-xs text-muted-foreground">{filtered.length} task · {projectName}</p>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              <ul className="divide-y divide-border/70 lg:hidden">
                {filtered.map((t) => {
                  const p = wsProjects.find((pr) => pr.id === t.projectId);
                  const pct = computeProgress(t);
                  return (
                    <li key={t.id}>
                      <Link href={`/app/tasks/${t.id}`} className="flex items-center gap-3 px-5 py-3.5 active:bg-muted">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold text-foreground">{t.name}</span>
                          <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="truncate">{p?.icon} {p?.name}</span>
                            {t.dueDate && <span className="shrink-0">· {formatDate(t.dueDate, "d MMM")}</span>}
                          </span>
                          <span className="mt-2 flex items-center gap-2">
                            <StatusBadge status={t.status} dot={false} />
                            <DifficultyBadge difficulty={t.difficulty} />
                          </span>
                        </span>
                        <ProgressRing value={pct} size={44} stroke={4.5} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[860px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Task</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Status</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Kesulitan</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Sumber</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Progress</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Jatuh Tempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filtered.map((t) => {
                      const p = wsProjects.find((pr) => pr.id === t.projectId);
                      return (
                        <tr key={t.id} className="transition-colors hover:bg-muted">
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-foreground">{t.name}</div>
                            <div className="text-xs text-muted-foreground">{p?.icon} {p?.name}</div>
                          </td>
                          <td className="px-5 py-3.5"><StatusBadge status={t.status} dot={false} /></td>
                          <td className="px-5 py-3.5"><DifficultyBadge difficulty={t.difficulty} /></td>
                          <td className="px-5 py-3.5"><SourceBadge source={t.source} /></td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <Progress value={computeProgress(t)} size="sm" className="w-20" />
                              <span className="text-xs tabular-nums text-muted-foreground">{computeProgress(t)}%</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-muted-foreground">
                            {t.dueDate ? formatDate(t.dueDate, "d MMM yyyy") : <span className="text-muted-foreground/50">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
