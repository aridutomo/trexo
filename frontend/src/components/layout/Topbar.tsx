"use client";

import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { EnvBadge } from "@/components/layout/EnvBadge";

export function Topbar({
  title,
  backHref,
  backLabel,
  onSearchClick,
  onOpenPalette,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  onSearchClick?: () => void;
  onOpenPalette?: () => void;
}) {
  return (
    <header className="glass-bg sticky top-0 z-20 border-b border-border/60 pt-safe">
      <div className="flex h-14 items-center gap-1.5 px-2 sm:px-4 lg:h-16 lg:px-8">
        {backHref ? (
          <Link
            href={backHref}
            className="flex h-11 min-w-0 shrink items-center gap-0.5 rounded-xl pl-1 pr-2 text-brand-600 transition-colors active:bg-muted dark:text-brand-400 lg:hidden"
            aria-label={`Kembali ke ${backLabel ?? "sebelumnya"}`}
          >
            <ChevronLeft className="h-6 w-6 shrink-0" strokeWidth={2.4} />
            <span className="max-w-[9rem] truncate text-[15px] font-semibold">{backLabel}</span>
          </Link>
        ) : null}

        <h1
          className={
            backHref
              ? "hidden min-w-0 truncate text-lg font-bold tracking-tight text-foreground lg:block lg:text-xl"
              : "min-w-0 truncate pl-2 text-lg font-bold tracking-tight text-foreground lg:pl-0 lg:text-xl"
          }
        >
          {title}
        </h1>
        <EnvBadge />

        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={onSearchClick}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-muted active:bg-muted lg:hidden"
            aria-label="Cari task"
          >
            <Search className="h-[22px] w-[22px]" />
          </button>

          <button
            onClick={onOpenPalette}
            className="hidden h-10 w-80 cursor-pointer items-center gap-2.5 rounded-full bg-muted/80 px-4 text-sm text-muted-foreground transition-colors hover:bg-muted lg:flex"
            aria-label="Buka pencarian (Ctrl+K)"
          >
            <Search className="h-4 w-4" />
            <span className="flex-1 text-left">Cari task, project…</span>
            <kbd className="pointer-events-none select-none rounded-md bg-card px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground shadow-soft">
              Ctrl K
            </kbd>
          </button>

          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
