"use client";

import { useState } from "react";
import { Plus, Trash2, ListChecks } from "lucide-react";
import { Checkbox } from "@/components/ui/Checkbox";
import { Progress } from "@/components/ui/Progress";
import { useTrexo } from "@/lib/store";
import { cn, computeProgress } from "@/lib/utils";
import type { Task } from "@/lib/types";

export function TaskSteps({ task }: { task: Task }) {
  const addStep = useTrexo((s) => s.addStep);
  const toggleStep = useTrexo((s) => s.toggleStep);
  const updateStep = useTrexo((s) => s.updateStep);
  const deleteStep = useTrexo((s) => s.deleteStep);

  const [newStep, setNewStep] = useState("");
  const progress = computeProgress(task);
  const done = task.steps.filter((s) => s.completed).length;

  const submit = async () => {
    if (!newStep.trim()) return;
    const value = newStep.trim();
    setNewStep("");
    try {
      await addStep(task.id, value);
    } catch (e) {
      console.error("[trexo] addStep failed:", e);
    }
  };

  return (
    <section className="rounded-[28px] bg-card p-5 shadow-card sm:p-6" aria-label="Langkah">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-bold text-foreground">
          <ListChecks className="h-[18px] w-[18px] text-muted-foreground" aria-hidden />
          Langkah
        </h2>
        {task.steps.length > 0 && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold tabular-nums text-muted-foreground">
            {done}/{task.steps.length} · {progress}%
          </span>
        )}
      </div>

      {task.steps.length > 0 && (
        <div className="mb-4">
          <Progress value={progress} size="sm" />
        </div>
      )}

      <ul className="-mx-2 space-y-0.5">
        {task.steps.map((step) => (
          <li
            key={step.id}
            className="group flex min-h-[48px] items-center gap-3 rounded-2xl px-3 py-1.5 transition-colors hover:bg-muted/60"
          >
            <Checkbox
              checked={step.completed}
              onChange={() => toggleStep(task.id, step.id)}
              aria-label={step.name}
            />
            <input
              defaultValue={step.name}
              onBlur={(e) => {
                if (e.target.value.trim() && e.target.value !== step.name) {
                  updateStep(task.id, step.id, e.target.value.trim());
                }
              }}
              aria-label={`Langkah: ${step.name}`}
              enterKeyHint="done"
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className={cn(
                "min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none transition-colors sm:text-[15px]",
                step.completed ? "text-muted-foreground line-through" : "text-foreground"
              )}
            />
            <button
              onClick={() => deleteStep(task.id, step.id)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground/70 transition-all hover:bg-rose-50 hover:text-rose-500 focus:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              aria-label="Hapus step"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>

      {/* Add step */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="-mx-2 mt-1 flex min-h-[48px] items-center gap-3 rounded-2xl px-3 focus-within:bg-muted/60"
      >
        <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/40" aria-hidden>
          <Plus className="h-3 w-3 text-muted-foreground" />
        </span>
        <input
          aria-label="Langkah baru"
          enterKeyHint="send"
          value={newStep}
          onChange={(e) => setNewStep(e.target.value)}
          placeholder="Tambah langkah…"
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-[15px]"
        />
        {newStep.trim() && (
          <button
            type="submit"
            className="h-9 shrink-0 cursor-pointer rounded-full bg-brand-600 px-4 text-xs font-bold text-white transition-transform active:scale-95 dark:bg-brand-500"
          >
            Tambah
          </button>
        )}
      </form>

      {task.steps.length === 0 && (
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Pecah task jadi langkah kecil agar progres terhitung otomatis. Tanpa langkah, progres mengikuti status
          (To Do 0% · In Progress 50% · Review 75% · Done 100%).
        </p>
      )}
    </section>
  );
}
