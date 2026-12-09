import { IS_STAGING } from "@/lib/env";

/**
 * Bar penanda environment STAGING di atas semua halaman.
 * Hanya dirender di build staging; di production komponen ini tidak menghasilkan apa-apa.
 * Tingginya disimpan di CSS var --env-banner-h (diset di <body>, lihat app/layout.tsx)
 * supaya layout full-height (AppShell) bisa menyesuaikan.
 */
export function EnvBanner() {
  if (!IS_STAGING) return null;

  return (
    <div
      role="status"
      aria-label="Environment staging"
      className="relative z-[60] flex h-[var(--env-banner-h)] items-center justify-center gap-2 bg-amber-400 px-3 text-xs font-semibold tracking-wide text-amber-950 shadow-sm dark:bg-amber-500"
    >
      <span className="rounded bg-amber-950/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
        Staging
      </span>
      <span className="truncate">
        Lingkungan uji — data di sini bukan data production
      </span>
    </div>
  );
}
