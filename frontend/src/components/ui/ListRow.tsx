"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

/** Grup list ala iOS Settings: kartu membulat berisi baris dengan pemisah tipis. */
export function ListGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-3xl bg-card shadow-card divide-y divide-border/70 [&>*:first-child]:rounded-t-3xl [&>*:last-child]:rounded-b-3xl [&>*>button]:rounded-[inherit] [&>*]:overflow-visible", className)}>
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
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&>svg]:h-[18px] [&>svg]:w-[18px]",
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

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  /** Kelas warna titik penanda, mis. "bg-rose-500". */
  dot?: string;
  /** Kelas badge untuk nilai terpilih di baris, mis. "bg-rose-50 text-rose-700". */
  badge?: string;
}

/**
 * Baris pemilih ala iOS. HP/tablet: membuka bottom sheet berisi pilihan besar
 * (mudah dijangkau jempol). Desktop: menu popover kecil di bawah baris.
 */
export function SelectRow<T extends string>({
  icon,
  iconClassName,
  label,
  value,
  options,
  onChange,
}: {
  icon?: React.ReactNode;
  iconClassName?: string;
  label: string;
  value: T;
  options: PickerOption<T>[];
  onChange: (v: T) => void;
}) {
  const [mode, setMode] = useState<"closed" | "sheet" | "popover">("closed");
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.value === value);

  const close = (refocus = true) => {
    setMode("closed");
    if (refocus) triggerRef.current?.focus();
  };
  const pick = (v: T) => {
    if (v !== value) onChange(v);
    close();
  };

  // Popover: tutup saat klik di luar / Escape, fokus ke opsi terpilih.
  useEffect(() => {
    if (mode !== "popover") return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    listRef.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[role=option]") ?? []);
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx - 1);
    items[next]?.focus();
  };

  const optionList = (big: boolean) => (
    <div ref={listRef} role="listbox" aria-label={label} onKeyDown={onListKey} className={big ? "space-y-1.5" : "p-1.5"}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="option"
            aria-selected={on}
            onClick={() => pick(o.value)}
            className={cn(
              "flex w-full cursor-pointer items-center gap-3 text-left outline-none transition-colors",
              big
                ? cn("min-h-[60px] rounded-2xl px-4 py-3 ring-1 ring-inset", on ? "bg-brand-50 ring-brand-500 dark:bg-brand-500/10" : "ring-border hover:bg-muted/60 active:bg-muted")
                : cn("min-h-[44px] rounded-lg px-3 py-2 focus-visible:bg-muted", on ? "bg-brand-50 dark:bg-brand-500/10" : "hover:bg-muted")
            )}
          >
            {o.dot && <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", o.dot)} aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className={cn("block font-semibold text-foreground", big ? "text-[15px]" : "text-sm")}>{o.label}</span>
              {o.hint && <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{o.hint}</span>}
            </span>
            <Check
              className={cn("h-[18px] w-[18px] shrink-0 text-brand-600 dark:text-brand-400", on ? "opacity-100" : "opacity-0")}
              strokeWidth={2.75}
              aria-hidden
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={mode !== "closed"}
        onClick={() => {
          if (mode !== "closed") return close(false);
          setMode(window.matchMedia("(min-width: 1024px)").matches ? "popover" : "sheet");
        }}
        className={cn(
          "flex min-h-[56px] w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/60 active:bg-muted",
          mode === "popover" && "bg-muted/60"
        )}
      >
        {icon && (
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&>svg]:h-[18px] [&>svg]:w-[18px]",
              iconClassName
            )}
            aria-hidden
          >
            {icon}
          </span>
        )}
        <span className="min-w-0 flex-1 text-[15px] font-medium text-foreground">{label}</span>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-semibold",
            current?.badge ?? "text-muted-foreground"
          )}
        >
          {current?.dot && <span className={cn("h-1.5 w-1.5 rounded-full", current.dot)} aria-hidden />}
          {current?.label ?? value}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground/70 transition-transform duration-200", mode === "popover" && "rotate-180")}
          aria-hidden
        />
      </button>

      {mode === "popover" && (
        <div className="absolute right-3 top-full z-40 -mt-1 w-72 origin-top-right animate-scale-in rounded-2xl bg-popover shadow-float ring-1 ring-border/60">
          {optionList(false)}
        </div>
      )}

      <Modal open={mode === "sheet"} onClose={() => close()} title={label} size="sm">
        {optionList(true)}
      </Modal>
    </div>
  );
}
