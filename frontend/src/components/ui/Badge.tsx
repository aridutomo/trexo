import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: "slate" | "brand" | "emerald" | "amber" | "rose" | "blue" | "violet" | "sky" | "orange";
  dot?: boolean;
  size?: "sm" | "md";
}

// Pill lembut tanpa garis tepi — warna + teks (bukan warna saja) agar tetap terbaca.
const toneClasses: Record<NonNullable<BadgeProps["tone"]>, string> = {
  slate: "bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
  brand: "bg-brand-500/10 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300",
  emerald: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
  amber: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
  rose: "bg-rose-500/10 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
  blue: "bg-blue-500/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300",
  violet: "bg-violet-500/10 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  sky: "bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
  orange: "bg-orange-500/10 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300",
};

const dotClasses: Record<NonNullable<BadgeProps["tone"]>, string> = {
  slate: "bg-slate-400",
  brand: "bg-brand-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  sky: "bg-sky-500",
  orange: "bg-orange-500",
};

export function Badge({ className, tone = "slate", dot, size = "sm", children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-semibold",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotClasses[tone])} aria-hidden />}
      {children}
    </span>
  );
}
