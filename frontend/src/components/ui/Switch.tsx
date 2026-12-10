"use client";

import { cn } from "@/lib/utils";

/** Saklar ala iOS: 51×31, knob 27px, warna brand saat aktif. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn(
        "group relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full p-[2px] transition-colors duration-200 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        "disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-brand-600 dark:bg-brand-500" : "bg-slate-300 dark:bg-slate-600",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none block h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)]",
          "transition-transform duration-200 ease-out group-active:scale-x-110",
          checked ? "translate-x-5 group-active:origin-right" : "translate-x-0 group-active:origin-left"
        )}
      />
    </button>
  );
}
