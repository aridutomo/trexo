"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

// Field dasar: 16px di mobile (mencegah auto-zoom iOS), tinggi ≥44px, label terlihat.
export const fieldBase =
  "w-full rounded-xl bg-card text-base text-foreground ring-1 ring-inset ring-input transition-shadow placeholder:text-muted-foreground/80 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm";
export const fieldError = "ring-rose-400 focus:ring-rose-500 dark:ring-rose-500/60";
export const labelBase = "mb-1.5 block text-[13px] font-semibold text-foreground";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leftIcon, rightIcon, id, ...props }, ref) => {
    const auto = useId();
    const inputId = id || props.name || auto;
    const msgId = `${inputId}-msg`;
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className={labelBase}>
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
              {leftIcon}
            </span>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={!!error || undefined}
            aria-describedby={error || hint ? msgId : undefined}
            className={cn(
              fieldBase,
              "h-12 px-3.5 sm:h-11",
              leftIcon && "pl-10",
              rightIcon && "pr-11",
              error && fieldError,
              className
            )}
            {...props}
          />
          {rightIcon && (
            <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center">{rightIcon}</span>
          )}
        </div>
        {error ? (
          <p id={msgId} role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : hint ? (
          <p id={msgId} className="mt-1.5 text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const auto = useId();
    const inputId = id || props.name || auto;
    const msgId = `${inputId}-msg`;
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className={labelBase}>
            {label}
          </label>
        )}
        <textarea
          id={inputId}
          ref={ref}
          aria-invalid={!!error || undefined}
          aria-describedby={error || hint ? msgId : undefined}
          className={cn(fieldBase, "px-3.5 py-3 leading-relaxed", error && fieldError, className)}
          {...props}
        />
        {error ? (
          <p id={msgId} role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : hint ? (
          <p id={msgId} className="mt-1.5 text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
