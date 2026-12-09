"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarClock, ListChecks, MessageSquare, Flame } from "lucide-react";
import { ProgressRing } from "@/components/ui/Progress";
import { StatusPill, StatusSheet } from "@/components/task/StatusSheet";
import { useTrexo } from "@/lib/store";
import { computeProgress, formatDate, cn, isOverdue } from "@/lib/utils";
import { PRIORITY_META, type Project, type Task } from "@/lib/types";

const priorityDot: Record<Task["priority"], string> = {
  low: "bg-blue-500",
  medium: "bg-amber-500",
  high: "bg-orange-500",
  urgent: "bg-rose-500",
};

/** Kartu task untuk HP & daftar: ringkas, ketuk untuk buka, ketuk status untuk ganti. */
export function TaskCard({
  task,
  project,
  commentCount = 0,
  className,
}: {
  task: Task;
  project?: Project;
  commentCount?: number;
  className?: string;
}) {
  const moveTask = useTrexo((s) => s.moveTask);
  const [statusOpen, setStatusOpen] = useState(false);
  const progress = computeProgress(task);
  const overdue = isOverdue(task);
  const stepsDone = task.steps.filter((s) => s.completed).length;
  const done = task.status === "done";

  return (
    <>
      <div
        className={cn(
          "relative rounded-3xl bg-card p-4 shadow-card transition-shadow hover:shadow-lift",
          className
        )}
      >
        {/* Seluruh kartu bisa diketuk (link di belakang kontrol lain) */}
        <Link
          href={`/app/tasks/${task.id}`}
          className="pressable absolute inset-0 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Buka task ${task.name}`}
        />
        <div className="pointer-events-none relative flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
              {project && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <span aria-hidden>{project.icon}</span>
                  <span className="max-w-[10rem] truncate">{project.name}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <span className={cn("h-2 w-2 rounded-full", priorityDot[task.priority])} aria-hidden />
                {PRIORITY_META[task.priority].label}
                {task.priority === "urgent" && <Flame className="h-3 w-3 text-rose-500" aria-hidden />}
              </span>
            </div>
            <h3
              className={cn(
                "line-clamp-2 text-[15px] font-semibold leading-snug text-foreground",
                done && "text-muted-foreground line-through decoration-muted-foreground/50"
              )}
            >
              {task.name}
            </h3>
          </div>
          <ProgressRing value={progress} size={42} stroke={4.5}>
            <span className="text-[10px] font-bold tabular-nums text-foreground">{progress}</span>
          </ProgressRing>
        </div>

        <div className="pointer-events-none relative mt-3 flex items-center gap-3 text-xs text-muted-foreground">
          <StatusPill
            status={task.status}
            className="pointer-events-auto"
            onClick={(e) => {
              e.preventDefault();
              setStatusOpen(true);
            }}
          />
          <span className="flex min-w-0 items-center gap-3">
            {task.dueDate && (
              <span className={cn("inline-flex items-center gap-1 font-medium", overdue && "text-rose-600 dark:text-rose-400")}>
                <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                {overdue ? "Terlambat · " : ""}
                {formatDate(task.dueDate, "d MMM")}
              </span>
            )}
            {task.steps.length > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <ListChecks className="h-3.5 w-3.5" aria-hidden />
                {stepsDone}/{task.steps.length}
              </span>
            )}
            {commentCount > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                {commentCount}
              </span>
            )}
          </span>
        </div>
      </div>

      <StatusSheet
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        value={task.status}
        taskName={task.name}
        onChange={(s) => moveTask(task.id, s)}
      />
    </>
  );
}
