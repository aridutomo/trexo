"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface DropdownItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  divider?: boolean;
}

interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
  /** Open the menu above the trigger (for triggers near the bottom of a panel). */
  dropUp?: boolean;
  className?: string;
}

export function Dropdown({ trigger, items, align = "right", dropUp = false, className }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <div onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu">{trigger}</div>
      {open && (
        <div
          className={cn(
            "absolute z-40 min-w-[220px] overflow-hidden rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-float ring-1 ring-border/60 animate-scale-in",
            dropUp ? "bottom-full mb-1.5" : "top-full mt-1.5",
            align === "right"
              ? dropUp
                ? "right-0 origin-bottom-right"
                : "right-0 origin-top-right"
              : dropUp
                ? "left-0 origin-bottom-left"
                : "left-0 origin-top-left"
          )}
        >
          {items.map((item, i) =>
            item.divider ? (
              <div key={i} className="mx-2 my-1 h-px bg-border" />
            ) : (
              <button
                key={i}
                onClick={() => {
                  item.onClick?.();
                  setOpen(false);
                }}
                className={cn(
                  "flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors sm:min-h-0",
                  item.danger
                    ? "text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    : "text-foreground hover:bg-muted"
                )}
              >
                {item.icon && <span className="text-muted-foreground">{item.icon}</span>}
                {item.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
