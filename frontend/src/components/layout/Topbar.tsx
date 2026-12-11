"use client";

import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { EnvBadge } from "@/components/layout/EnvBadge";
import { Breadcrumbs, type Crumb } from "@/components/layout/Breadcrumbs";

export function Topbar({
  title,
  backHref,
  crumbs,
  onSearchClick,
  onOpenPalette,
}: {
  title: string;
  backHref?: string;
  crumbs: Crumb[];
  onSearchClick?: () => void;
  onOpenPalette?: () => void;
}) {
  const showTrail = crumbs.length > 1;
  return (
    <header className="glass-bg sticky top-0 z-20 border-b border-border/60 pt-safe">
      <div className="flex h-14 items-center gap-1 px-2 sm:px-4 lg:h-[72px] lg:px-8">
        {backHref && (
          <Link
            href={backHref}
            className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-brand-600 transition-colors active:bg-muted dark:text-brand-400 lg:hidden"
            aria-label="Kembali"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={2.4} />
          </Link>
        )}

        <div className={backHref ? "min-w-0" : "min-w-0 pl-2 lg:pl-0"}>
          {showTrail && <Breadcrumbs items={crumbs} className="-ml-1.5 mb-0.5 hidden lg:block" />}
          <h1 className="truncate text-lg font-bold tracking-tight text-foreground lg:text-xl lg:leading-tight">{title}</h1>
        </div>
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
            className="hidden h-10 w-80 cursor-pointer items-center gap-2.5 rounded-lg bg-muted/80 px-4 text-sm text-muted-foreground transition-colors hover:bg-muted lg:flex"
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
      {showTrail && (
        <Breadcrumbs items={crumbs} className="-mt-1.5 px-2.5 pb-1 sm:px-4 lg:hidden" />
      )}
    </header>
  );
}
