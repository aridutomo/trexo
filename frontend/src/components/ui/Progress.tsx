import { cn, clampPercent } from "@/lib/utils";

export interface ProgressProps {
  value: number; // 0-100
  className?: string;
  barClassName?: string;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

export const progressColor = (value: number) => {
  if (value >= 100) return "bg-emerald-500";
  if (value >= 50) return "bg-brand-500";
  if (value > 0) return "bg-amber-500";
  return "bg-slate-300 dark:bg-slate-600";
};

const strokeColor = (value: number) => {
  if (value >= 100) return "stroke-emerald-500";
  if (value >= 50) return "stroke-brand-500";
  if (value > 0) return "stroke-amber-500";
  return "stroke-slate-300 dark:stroke-slate-600";
};

export function Progress({ value, className, barClassName, size = "md", showLabel }: ProgressProps) {
  const pct = clampPercent(value);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          "w-full overflow-hidden rounded-full bg-muted",
          size === "sm" ? "h-1.5" : size === "lg" ? "h-3" : "h-2"
        )}
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-700 ease-out", barClassName ?? progressColor(pct))}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">{pct}%</span>
      )}
    </div>
  );
}

/** Cincin progres (SVG) — untuk ringkasan ringkas di kartu. */
export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  className,
  trackClassName = "stroke-muted",
  barClassName,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  trackClassName?: string;
  barClassName?: string;
  children?: React.ReactNode;
}) {
  const pct = clampPercent(value);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Progress ${pct}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClassName} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={cn("transition-[stroke-dashoffset] duration-700 ease-out", barClassName ?? strokeColor(pct))}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {children ?? <span className="text-xs font-bold tabular-nums text-foreground">{pct}%</span>}
      </span>
    </div>
  );
}
