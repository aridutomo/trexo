"use client";

import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Grup list ala iOS Settings: kartu membulat berisi baris dengan pemisah tipis. */
export function ListGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-3xl bg-card shadow-card divide-y divide-border/70", className)}>
      {children}
    </div>
  );
}

interface ListRowProps {
  icon?: React.ReactNode;
  iconClassName?: string;
  iconStyle?: React.CSSProperties;
  label: React.ReactNode;
  sublabel?: React.ReactNode;
  value?: React.ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  href?: never;
  className?: string;
  children?: React.ReactNode; // kontrol di kanan (switch, dsb.) atau overlay select
  danger?: boolean;
}

export function ListRow({
  icon,
  iconClassName,
  iconStyle,
  label,
  sublabel,
  value,
  chevron,
  onClick,
  className,
  children,
  danger,
}: ListRowProps) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "relative flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left",
        onClick && "cursor-pointer transition-colors hover:bg-muted/60 active:bg-muted",
        className
      )}
    >
      {icon && (
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground [&>svg]:h-[18px] [&>svg]:w-[18px]",
            iconClassName
          )}
          style={iconStyle}
          aria-hidden
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[15px] font-medium text-foreground", danger && "text-rose-600 dark:text-rose-400")}>
          {label}
        </span>
        {sublabel && <span className="mt-0.5 block text-xs text-muted-foreground">{sublabel}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-sm text-muted-foreground">{value}</span>}
      {children}
      {chevron && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden />}
    </Comp>
  );
}

/**
 * Baris yang membuka picker native OS (select transparan menutupi baris) —
 * di HP muncul roda/daftar bawaan yang besar & mudah dijangkau jempol.
 */
export function SelectRow<T extends string>({
  icon,
  iconClassName,
  label,
  value,
  options,
  onChange,
  display,
}: {
  icon?: React.ReactNode;
  iconClassName?: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  display?: React.ReactNode;
}) {
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <label className="relative flex min-h-[56px] w-full cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/60 focus-within:bg-muted/60">
      {icon && (
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground [&>svg]:h-[18px] [&>svg]:w-[18px]",
            iconClassName
          )}
          aria-hidden
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1 text-[15px] font-medium text-foreground">{label}</span>
      <span className="shrink-0 text-sm text-muted-foreground">{display ?? current}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
