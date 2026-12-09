"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  className?: string;
  "aria-label"?: string;
  disabled?: boolean;
}

export function Checkbox({ checked, onChange, className, disabled, ...rest }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        // Lingkaran 22px ala iOS; area sentuh diperluas ke ±42px lewat ::before.
        "relative flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-all duration-200 ease-out before:absolute before:-inset-2.5 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500"
          : "border-muted-foreground/40 bg-card hover:border-brand-400",
        className
      )}
      {...rest}
    >
      {checked && <Check className="h-3.5 w-3.5 animate-pop" strokeWidth={3.2} />}
    </button>
  );
}
