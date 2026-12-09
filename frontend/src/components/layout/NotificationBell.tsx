"use client";

// Tombol lonceng + panel pengingat. Membaca dari store (notifications di-load
// saat bootstrap oleh AppShell). Klik item -> tandai dibaca + arahkan ke
// targetUrl (deep link task). "Tutup" (X) = snooze 24 jam (dismissNotification).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  ClipboardCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { useTrexo, selectUnreadNotificationCount } from "@/lib/store";
import {
  NOTIF_SEVERITY_META,
  type Notification,
  type NotificationSeverity,
} from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";
import { EmptyState } from "@/components/ui/EmptyState";

// Ikon per severity (warna diambil dari NOTIF_SEVERITY_META).
const SEVERITY_ICON: Record<NotificationSeverity, LucideIcon> = {
  urgent: AlertTriangle,
  warning: AlarmClock,
  info: BellRing,
};

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const notifications = useTrexo((s) => s.notifications);
  const unread = useTrexo(selectUnreadNotificationCount);
  const loadNotifications = useTrexo((s) => s.loadNotifications);
  const markRead = useTrexo((s) => s.markNotificationRead);
  const markAllRead = useTrexo((s) => s.markAllNotificationsRead);
  const dismiss = useTrexo((s) => s.dismissNotification);

  // Segarkan berkala (mis. hasil review masuk) selama tab terlihat.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void loadNotifications().catch(() => {});
    }, 120_000);
    return () => clearInterval(id);
  }, [loadNotifications]);

  // Tutup panel saat klik di luar / tekan Escape (sama pola dengan Dropdown).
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

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void loadNotifications(); // segarkan daftar tiap buka
  };

  const handleClickItem = (n: Notification) => {
    if (!n.isRead) markRead(n.id);
    setOpen(false);
    router.push(n.targetUrl);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={handleToggle}
        className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-muted active:bg-muted lg:h-10 lg:w-10"
        aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
        aria-expanded={open}
      >
        <Bell className="h-[22px] w-[22px] lg:h-5 lg:w-5" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background animate-pop">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-2 top-[calc(env(safe-area-inset-top)+3.75rem)] z-40 origin-top animate-scale-in overflow-hidden rounded-3xl bg-popover text-popover-foreground shadow-float ring-1 ring-border/60 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[400px] sm:origin-top-right">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-foreground">Notifikasi</span>
              {unread > 0 && (
                <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                  {unread} baru
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-semibold text-brand-600 transition-colors hover:bg-muted dark:text-brand-400"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Tandai dibaca
              </button>
            )}
          </div>

          {/* Daftar */}
          {notifications.length === 0 ? (
            <div className="p-3">
              <EmptyState
                icon={<Bell className="h-5 w-5" />}
                title="Tidak ada notifikasi"
                description="Pengingat task yang mendekati jatuh tempo akan muncul di sini."
                className="border-0 bg-transparent py-10"
              />
            </div>
          ) : (
            <ul className="scrollbar-thin max-h-[min(70dvh,520px)] overflow-y-auto overscroll-contain p-1.5">
              {notifications.map((n) => {
                const meta = NOTIF_SEVERITY_META[n.severity];
                const Icon = n.type === "review_feedback" ? ClipboardCheck : SEVERITY_ICON[n.severity];
                return (
                  <li key={n.id} className="group relative">
                    <button
                      onClick={() => handleClickItem(n)}
                      className={cn(
                        "flex w-full cursor-pointer gap-3 rounded-2xl py-3 pl-3 pr-10 text-left transition-colors hover:bg-muted active:bg-muted",
                        !n.isRead && "bg-brand-50/60 dark:bg-brand-500/10",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
                          meta.bg,
                          meta.ring,
                        )}
                      >
                        <Icon className={cn("h-4 w-4", meta.icon)} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">{n.title}</span>
                          {!n.isRead && (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" aria-hidden />
                          )}
                        </span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                        {n.type === "review_feedback" && (
                          <span className={cn("mt-0.5 inline-block text-[11px] font-medium", meta.text)}>
                            {formatRelative(n.createdAt)}
                          </span>
                        )}
                        {n.dueAt && (
                          <span className={cn("mt-0.5 inline-block text-[11px] font-medium", meta.text)}>
                            {formatRelative(n.dueAt)}
                          </span>
                        )}
                      </span>
                    </button>

                    {/* Tutup / snooze 24 jam */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        dismiss(n.id);
                      }}
                      className="absolute right-2.5 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-opacity hover:bg-card hover:text-foreground focus:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                      aria-label="Sembunyikan notifikasi"
                      title="Sembunyikan 24 jam"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
