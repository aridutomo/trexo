"use client";

import { useEffect, useState } from "react";
import { Plus, X, Lightbulb, Users, FileText } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input, Textarea, labelBase } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/utils";
import { useTrexo } from "@/lib/store";
import type { TaskDifficulty, TaskPriority, TaskSource, TaskStatus } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  defaultStatus?: TaskStatus;
  /** Tampilkan pemilih project (dipakai tombol + global di tab bar). */
  allowProjectChange?: boolean;
  onCreate?: (taskId: string) => void;
}

type Tone = "emerald" | "amber" | "rose" | "blue" | "orange";
const toneOn: Record<Tone, string> = {
  emerald: "bg-emerald-500 text-white",
  amber: "bg-amber-500 text-white",
  rose: "bg-rose-500 text-white",
  blue: "bg-blue-500 text-white",
  orange: "bg-orange-500 text-white",
};

const difficulties: { value: TaskDifficulty; label: string; tone: Tone }[] = [
  { value: "easy", label: "Mudah", tone: "emerald" },
  { value: "medium", label: "Medium", tone: "amber" },
  { value: "hard", label: "Susah", tone: "rose" },
];

const priorities: { value: TaskPriority; label: string; tone: Tone }[] = [
  { value: "low", label: "Rendah", tone: "blue" },
  { value: "medium", label: "Sedang", tone: "amber" },
  { value: "high", label: "Tinggi", tone: "orange" },
  { value: "urgent", label: "Darurat", tone: "rose" },
];

function ChipGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; tone: Tone }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className={labelBase}>{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "h-10 cursor-pointer rounded-full px-4 text-sm font-semibold transition-all duration-200 ease-out active:scale-95",
                on ? toneOn[o.tone] : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const empty = {
  name: "",
  description: "",
  source: "own_idea" as TaskSource,
  difficulty: "medium" as TaskDifficulty,
  priority: "medium" as TaskPriority,
  isDocumentTask: false,
  steps: [""],
};

export function AddTaskModal({ open, onClose, projectId, defaultStatus = "todo", allowProjectChange, onCreate }: Props) {
  const addTask = useTrexo((s) => s.addTask);
  const projects = useTrexo((s) => s.projects);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);
  const [form, setForm] = useState(empty);
  const [pid, setPid] = useState(projectId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm(empty);
      setPid(projectId);
      setError("");
    }
  }, [open, projectId]);

  const wsProjects = projects.filter((p) => p.workspaceId === activeWorkspaceId);

  const submit = async () => {
    if (saving) return;
    if (!form.name.trim()) {
      setError("Nama task wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const steps = form.steps.map((s) => s.trim()).filter(Boolean);
      const task = await addTask({
        projectId: pid,
        name: form.name.trim(),
        description: form.description.trim(),
        status: defaultStatus,
        source: form.source,
        difficulty: form.difficulty,
        priority: form.priority,
        isDocumentTask: form.isDocumentTask,
        steps,
      });
      onCreate?.(task.id);
      onClose();
    } catch (e) {
      console.error("[trexo] addTask failed:", e);
      setError("Gagal menyimpan task. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Task baru"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} loading={saving} size="lg" className="sm:h-10 sm:px-5 sm:text-sm">
            Buat task
          </Button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {allowProjectChange && wsProjects.length > 1 && (
          <Select
            label="Project"
            value={pid}
            onChange={(e) => setPid(e.target.value)}
            options={wsProjects.map((p) => ({ value: p.id, label: `${p.icon} ${p.name}` }))}
          />
        )}

        <Input
          label="Nama task"
          placeholder="cth. Implementasi login Google"
          value={form.name}
          error={error && !form.name.trim() ? error : undefined}
          onChange={(e) => {
            setError("");
            setForm((f) => ({ ...f, name: e.target.value }));
          }}
          enterKeyHint="next"
          autoFocus
        />

        <Textarea
          label="Deskripsi"
          rows={3}
          placeholder="Opsional — jelaskan singkat"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />

        <ChipGroup label="Prioritas" value={form.priority} options={priorities} onChange={(v) => setForm((f) => ({ ...f, priority: v }))} />
        <ChipGroup label="Kesulitan" value={form.difficulty} options={difficulties} onChange={(v) => setForm((f) => ({ ...f, difficulty: v }))} />

        <div>
          <span className={labelBase}>Sumber ide</span>
          <SegmentedControl
            aria-label="Sumber ide"
            className="flex w-full"
            value={form.source}
            onChange={(v) => setForm((f) => ({ ...f, source: v }))}
            options={[
              { value: "own_idea", label: <><Lightbulb className="h-4 w-4" /> Ide sendiri</> },
              { value: "user_request", label: <><Users className="h-4 w-4" /> Permintaan user</> },
            ]}
          />
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-muted/70 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-muted-foreground" aria-hidden>
            <FileText className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">Ada dokumen</p>
            <p className="text-xs text-muted-foreground">Task ini punya dokumen pendukung</p>
          </div>
          <Switch
            checked={form.isDocumentTask}
            onChange={(v) => setForm((f) => ({ ...f, isDocumentTask: v }))}
            label="Ada dokumen task"
          />
        </div>

        <div>
          <span className={labelBase}>
            Langkah <span className="font-normal text-muted-foreground">(opsional)</span>
          </span>
          <div className="space-y-2">
            {form.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                  {i + 1}
                </span>
                <input
                  value={step}
                  aria-label={`Langkah ${i + 1}`}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, steps: f.steps.map((s, idx) => (idx === i ? e.target.value : s)) }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (i === form.steps.length - 1 && step.trim()) setForm((f) => ({ ...f, steps: [...f.steps, ""] }));
                    }
                  }}
                  enterKeyHint="next"
                  placeholder={i === 0 ? "cth. Buat endpoint API" : `Langkah ${i + 1}`}
                  className="h-11 flex-1 rounded-xl bg-muted/70 px-3.5 text-base text-foreground placeholder:text-muted-foreground/80 focus:bg-card focus:outline-none focus:ring-2 focus:ring-brand-500 sm:h-10 sm:text-sm"
                />
                {form.steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, steps: f.steps.filter((_, idx) => idx !== i) }))}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    aria-label={`Hapus langkah ${i + 1}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, steps: [...f.steps, ""] }))}
            className="mt-2 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand-600 transition-colors hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
          >
            <Plus className="h-4 w-4" />
            Tambah langkah
          </button>
        </div>
        {error && form.name.trim() && (
          <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
