"use client";

import { Check, Circle, CircleDashed, CircleDot, CircleCheckBig } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { STATUS_META, STATUS_ORDER, type TaskStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS_ICON: Record<TaskStatus, typeof Circle> = {
  todo: Circle,
  in_progress: CircleDashed,
  review: CircleDot,
  done: CircleCheckBig,
};

export const STATUS_TINT: Record<TaskStatus, { icon: string; soft: string; solid: string }> = {
  todo: { icon: "text-slate-500", soft: "bg-slate-500/10 text-slate-700 dark:text-slate-300", solid: "bg-slate-500" },
  in_progress: { icon: "text-blue-500", soft: "bg-blue-500/10 text-blue-700 dark:text-blue-300", solid: "bg-blue-500" },
  review: { icon: "text-amber-500", soft: "bg-amber-500/15 text-amber-800 dark:text-amber-300", solid: "bg-amber-500" },
  done: { icon: "text-emerald-500", soft: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", solid: "bg-emerald-500" },
};

const HINT: Record<TaskStatus, string> = {
  todo: "Belum dikerjakan",
  in_progress: "Sedang dikerjakan",
  review: "Menunggu dicek / direview",
  done: "Selesai & sudah dipublish",
};

/** Pilih status dengan satu ketukan — pengganti drag-and-drop di layar sentuh. */
export function StatusSheet({
  open,
  onClose,
  value,
  onChange,
  taskName,
}: {
  open: boolean;
  onClose: () => void;
  value: TaskStatus;
  onChange: (s: TaskStatus) => void;
  taskName?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Ubah status" description={taskName} size="sm">
      <div className="space-y-2" role="radiogroup" aria-label="Status task">
        {STATUS_ORDER.map((s) => {
          const Icon = STATUS_ICON[s];
          const on = s === value;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                if (!on) onChange(s);
                onClose();
              }}
              className={cn(
                "pressable flex min-h-[60px] w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 text-left ring-1 ring-inset",
                on ? "bg-brand-50 ring-2 ring-brand-500 dark:bg-brand-500/10" : "ring-border hover:bg-muted"
              )}
            >
              <Icon className={cn("h-6 w-6 shrink-0", STATUS_TINT[s].icon)} strokeWidth={2.2} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-foreground">{STATUS_META[s].label}</span>
                <span className="block text-xs text-muted-foreground">{HINT[s]}</span>
              </span>
              {on && <Check className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

/** Pill status yang bisa diketuk. */
export function StatusPill({
  status,
  onClick,
  className,
}: {
  status: TaskStatus;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
}) {
  const Icon = STATUS_ICON[status];
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-label={onClick ? `Status: ${STATUS_META[status].label}. Ketuk untuk mengubah` : undefined}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold",
        STATUS_TINT[status].soft,
        onClick && "relative cursor-pointer transition-transform active:scale-95 before:absolute before:-inset-2 before:content-['']",
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
      {STATUS_META[status].label}
    </Comp>
  );
}
