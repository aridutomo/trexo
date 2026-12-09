"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Trash2,
  Calendar,
  Clock,
  Info,
  FileText,
  Flag,
  Gauge,
  Lightbulb,
  RefreshCw,
} from "lucide-react";
import { useTrexo } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { DatePicker } from "@/components/ui/DatePicker";
import { ProgressRing } from "@/components/ui/Progress";
import { ListGroup, ListRow, SelectRow, type PickerOption } from "@/components/ui/ListRow";
import { Switch } from "@/components/ui/Switch";
import { TaskSteps } from "@/components/task/TaskSteps";
import { CommentSection } from "@/components/task/CommentSection";
import { TaskReviewCard } from "@/components/review/TaskReviewCard";
import { STATUS_ICON, STATUS_TINT } from "@/components/task/StatusSheet";
import {
  DIFFICULTY_META,
  PRIORITY_META,
  PRIORITY_ORDER,
  SOURCE_META,
  STATUS_META,
  STATUS_ORDER,
  type TaskDifficulty,
  type TaskPriority,
  type TaskSource,
} from "@/lib/types";
import { cn, computeProgress, formatDate, formatRelative, isOverdue } from "@/lib/utils";

const PRIORITY_HINT: Record<TaskPriority, [string, string]> = {
  low: ["Bisa dikerjakan nanti", "bg-blue-500"],
  medium: ["Kerjakan sesuai jadwal", "bg-amber-500"],
  high: ["Dahulukan dari yang lain", "bg-orange-500"],
  urgent: ["Harus segera ditangani", "bg-rose-500"],
};
const PRIORITY_OPTIONS: PickerOption<TaskPriority>[] = PRIORITY_ORDER.map((p) => ({
  value: p,
  label: PRIORITY_META[p].label,
  hint: PRIORITY_HINT[p][0],
  dot: PRIORITY_HINT[p][1],
  badge: cn(PRIORITY_META[p].bg, PRIORITY_META[p].text),
}));

const DIFFICULTY_HINT: Record<TaskDifficulty, [string, string]> = {
  easy: ["Cepat selesai, minim kendala", "bg-emerald-500"],
  medium: ["Butuh waktu & perhatian", "bg-amber-500"],
  hard: ["Kompleks, perlu riset atau bantuan", "bg-rose-500"],
};
const DIFFICULTY_OPTIONS: PickerOption<TaskDifficulty>[] = (["easy", "medium", "hard"] as const).map((d) => ({
  value: d,
  label: DIFFICULTY_META[d].label,
  hint: DIFFICULTY_HINT[d][0],
  dot: DIFFICULTY_HINT[d][1],
  badge: cn(DIFFICULTY_META[d].bg, DIFFICULTY_META[d].text),
}));

const SOURCE_HINT: Record<TaskSource, [string, string]> = {
  own_idea: ["Inisiatif dari diri sendiri", "bg-sky-500"],
  user_request: ["Diminta oleh user / atasan", "bg-violet-500"],
};
const SOURCE_OPTIONS: PickerOption<TaskSource>[] = (["own_idea", "user_request"] as const).map((s) => ({
  value: s,
  label: SOURCE_META[s].label,
  hint: SOURCE_HINT[s][0],
  dot: SOURCE_HINT[s][1],
  badge: cn(SOURCE_META[s].bg, SOURCE_META[s].text),
}));

/** Textarea yang tingginya mengikuti isi (judul & deskripsi). */
function useAutoGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return ref;
}

export default function TaskDetailPage() {
  const params = useParams<{ taskId: string }>();
  const router = useRouter();
  const taskId = params.taskId;

  const tasks = useTrexo((s) => s.tasks);
  const projects = useTrexo((s) => s.projects);
  const updateTask = useTrexo((s) => s.updateTask);
  const deleteTask = useTrexo((s) => s.deleteTask);
  const loadComments = useTrexo((s) => s.loadComments);

  const task = tasks.find((t) => t.id === taskId);
  const project = task ? projects.find((p) => p.id === task.projectId) : undefined;

  const [name, setName] = useState(task?.name ?? "");
  const [desc, setDesc] = useState(task?.description ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const nameRef = useAutoGrow(name);
  const descRef = useAutoGrow(desc);

  useEffect(() => {
    setName(task?.name ?? "");
    setDesc(task?.description ?? "");
  }, [task?.id, task?.name, task?.description]);

  useEffect(() => {
    if (taskId) void loadComments(taskId);
  }, [taskId, loadComments]);

  if (!task) {
    return (
      <div className="mx-auto max-w-2xl p-4 lg:p-8">
        <EmptyState
          icon={<Info className="h-6 w-6" />}
          title="Task tidak ditemukan"
          description="Task mungkin telah dihapus."
          action={
            <Link href="/app/projects">
              <Button variant="outline">Lihat project</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const progress = computeProgress(task);
  const stepsDone = task.steps.filter((s) => s.completed).length;
  const overdue = isOverdue(task);

  const commitName = () => {
    const v = name.trim();
    if (v && v !== task.name) updateTask(task.id, { name: v });
    else setName(task.name);
  };
  const commitDesc = () => {
    if (desc !== task.description) updateTask(task.id, { description: desc });
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteTask(task.id);
      router.push(project ? `/app/projects/${project.id}` : "/app/projects");
    } catch (e) {
      console.error("[trexo] deleteTask failed:", e);
      setDeleting(false);
    }
  };

  const properties = (
    <section aria-label="Properti" className="space-y-3">
      <ListGroup>
        <SelectRow<TaskPriority>
          icon={<Flag />}
          iconClassName="bg-rose-500 text-white"
          label="Prioritas"
          value={task.priority}
          options={PRIORITY_OPTIONS}
          onChange={(v) => updateTask(task.id, { priority: v })}
        />
        <SelectRow<TaskDifficulty>
          icon={<Gauge />}
          iconClassName="bg-amber-500 text-white"
          label="Kesulitan"
          value={task.difficulty}
          options={DIFFICULTY_OPTIONS}
          onChange={(v) => updateTask(task.id, { difficulty: v })}
        />
        <SelectRow<TaskSource>
          icon={<Lightbulb />}
          iconClassName="bg-sky-500 text-white"
          label="Sumber ide"
          value={task.source}
          options={SOURCE_OPTIONS}
          onChange={(v) => updateTask(task.id, { source: v })}
        />
        <ListRow icon={<FileText />} iconClassName="bg-violet-500 text-white" label="Ada dokumen">
          <Switch
            checked={task.isDocumentTask}
            onChange={(v) => updateTask(task.id, { isDocumentTask: v })}
            label="Ada dokumen task"
          />
        </ListRow>
        <div className="px-4 py-3">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white" aria-hidden>
              <Calendar className="h-[18px] w-[18px]" />
            </span>
            <span className="flex-1 text-[15px] font-medium text-foreground">Jatuh tempo</span>
            {overdue && <span className="text-xs font-bold text-rose-600 dark:text-rose-400">Terlambat</span>}
          </div>
          <DatePicker value={task.dueDate} onChange={(iso) => updateTask(task.id, { dueDate: iso })} />
        </div>
      </ListGroup>

      <ListGroup>
        <ListRow icon={<Clock />} label="Dibuat" value={formatDate(task.createdAt, "d MMM yyyy")} />
        <ListRow icon={<RefreshCw />} label="Diperbarui" value={formatRelative(task.updatedAt)} />
      </ListGroup>
    </section>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-8 lg:pt-8">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-3 lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-6">
        {/* Hero: judul + status */}
        <section className="order-1 rounded-3xl bg-card p-5 shadow-card sm:p-6 lg:col-span-2">
          {project && (
            <Link
              href={`/app/projects/${project.id}`}
              className="mb-3 hidden items-center gap-1.5 rounded-lg bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground lg:inline-flex"
            >
              <span aria-hidden>{project.icon}</span> {project.name}
            </Link>
          )}
          <div className="flex items-start gap-4">
            <textarea
              ref={nameRef}
              value={name}
              rows={1}
              aria-label="Nama task"
              onChange={(e) => setName(e.target.value.replace(/\n/g, ""))}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  (e.target as HTMLTextAreaElement).blur();
                }
              }}
              enterKeyHint="done"
              className="-mx-2 min-w-0 flex-1 resize-none overflow-hidden rounded-xl bg-transparent px-2 py-1 text-[22px] font-extrabold leading-tight tracking-tight text-foreground outline-none transition-colors hover:bg-muted/60 focus:bg-muted/60 sm:text-2xl"
            />
            <ProgressRing value={progress} size={58} stroke={6} />
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            {task.steps.length > 0
              ? `${stepsDone} dari ${task.steps.length} langkah selesai`
              : `Progress mengikuti status (${STATUS_META[task.status].label})`}
          </p>

          {/* Status: satu ketukan */}
          <div className="mt-5 grid grid-cols-4 gap-1.5 rounded-2xl bg-muted p-1.5" role="radiogroup" aria-label="Status">
            {STATUS_ORDER.map((s) => {
              const Icon = STATUS_ICON[s];
              const on = task.status === s;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => !on && updateTask(task.id, { status: s })}
                  className={cn(
                    "flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-bold leading-tight transition-all duration-200 ease-out sm:flex-row sm:gap-1.5 sm:text-xs",
                    on ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className={cn("h-5 w-5 sm:h-4 sm:w-4", on ? STATUS_TINT[s].icon : "")} strokeWidth={2.3} aria-hidden />
                  <span className="text-center">{STATUS_META[s].label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Deskripsi + langkah */}
        <div className="order-2 space-y-5 lg:col-span-2">
          <section className="rounded-3xl bg-card p-5 shadow-card sm:p-6">
            <h2 className="mb-2 text-[15px] font-bold text-foreground">Deskripsi</h2>
            <textarea
              ref={descRef}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              onBlur={commitDesc}
              rows={3}
              aria-label="Deskripsi task"
              placeholder="Tambahkan deskripsi, link, atau catatan…"
              className="-mx-2 w-[calc(100%+1rem)] resize-none overflow-hidden rounded-xl bg-transparent px-2 py-1.5 text-base leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 hover:bg-muted/60 focus:bg-muted/60 sm:text-[15px]"
            />
          </section>
          <TaskSteps task={task} />
        </div>

        {/* Kolom samping: properti, review, hapus */}
        <aside className="order-3 space-y-5 lg:col-start-3 lg:row-span-3 lg:row-start-1">
          {properties}
          <TaskReviewCard taskId={task.id} />
          <ListGroup className="hidden lg:block">
            <ListRow icon={<Trash2 />} iconClassName="bg-rose-500/10 text-rose-600 dark:text-rose-400" label="Hapus task" danger onClick={() => setConfirmDelete(true)} />
          </ListGroup>
        </aside>

        {/* Komentar */}
        <div className="order-4 lg:col-span-2">
          <CommentSection taskId={task.id} />
        </div>

        <ListGroup className="order-5 lg:hidden">
          <ListRow icon={<Trash2 />} iconClassName="bg-rose-500/10 text-rose-600 dark:text-rose-400" label="Hapus task" danger onClick={() => setConfirmDelete(true)} />
        </ListGroup>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Hapus task ini?"
        description={`“${task.name}” beserta semua langkah dan komentarnya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              <Trash2 className="h-4 w-4" />
              Hapus
            </Button>
          </>
        }
      >
        <span className="sr-only">Konfirmasi hapus</span>
      </Modal>
    </div>
  );
}
