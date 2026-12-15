"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileNav } from "./MobileNav";
import { MenuSheet } from "./MenuSheet";
import { CrumbLabelContext, type Crumb } from "./Breadcrumbs";
import { MobileSearchOverlay } from "./MobileSearchOverlay";
import { CommandPalette } from "./CommandPalette";
import { useTrexo } from "@/lib/store";
import { useSession } from "@/lib/auth-client";
import { TrexoLogo } from "@/components/brand/TrexoLogo";
import { registerServiceWorker } from "@/hooks/usePush";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const user = useTrexo((s) => s.user);
  const bootstrapped = useTrexo((s) => s.bootstrapped);
  const loginFromSession = useTrexo((s) => s.loginFromSession);
  const bootstrap = useTrexo((s) => s.bootstrap);
  const projects = useTrexo((s) => s.projects);
  const tasks = useTrexo((s) => s.tasks);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [crumbLabel, setCrumbLabel] = useState<string | undefined>();

  // Service worker: syarat PWA bisa di-install & menerima notifikasi push.
  useEffect(() => {
    void registerServiceWorker();
  }, []);

  // Ctrl/⌘+K membuka command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Auth gate + muat data. Proxy sudah menolak request tanpa cookie; di sini
  // sesi divalidasi sungguhan lalu store diisi.
  useEffect(() => {
    if (isPending) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (!user) loginFromSession(session.user);
    if (!bootstrapped) void bootstrap();
  }, [isPending, session, user, bootstrapped, loginFromSession, bootstrap, router]);

  // Judul halaman, tujuan tombol kembali & breadcrumb (hierarki yang bisa ditebak).
  const nav = ((): { title: string; backHref?: string; crumbs: Crumb[] } => {
    const home: Crumb = { label: "Beranda", href: "/app/dashboard", home: true };
    const projectsC: Crumb = { label: "Project", href: "/app/projects" };
    const reviewsC: Crumb = { label: "Review", href: "/app/reviews" };
    if (pathname === "/app/dashboard") return { title: "Beranda", crumbs: [{ label: "Beranda", home: true }] };
    if (pathname === "/app/projects") return { title: "Project", crumbs: [home, { label: "Project" }] };
    if (pathname.startsWith("/app/report")) return { title: "Laporan", crumbs: [home, { label: "Laporan" }] };
    if (pathname.startsWith("/app/settings")) return { title: "Pengaturan", crumbs: [home, { label: "Pengaturan" }] };
    if (pathname === "/app/reviews") return { title: "Review", crumbs: [home, { label: "Review" }] };
    if (pathname.startsWith("/app/reviews/")) {
      const t = crumbLabel ?? "Detail Review";
      return { title: t, backHref: "/app/reviews", crumbs: [home, reviewsC, { label: t }] };
    }
    const pm = pathname.match(/^\/app\/projects\/([^/]+)$/);
    if (pm) {
      const p = projects.find((x) => x.id === pm[1]);
      const name = p ? `${p.icon} ${p.name}` : "Project";
      return { title: p?.name ?? "Project", backHref: "/app/projects", crumbs: [home, projectsC, { label: name }] };
    }
    const tm = pathname.match(/^\/app\/tasks\/([^/]+)$/);
    if (tm) {
      const t = tasks.find((x) => x.id === tm[1]);
      const p = t ? projects.find((x) => x.id === t.projectId) : undefined;
      return {
        title: t?.name ?? "Detail Task",
        backHref: p ? `/app/projects/${p.id}` : "/app/projects",
        crumbs: [
          home,
          projectsC,
          ...(p ? [{ label: `${p.icon} ${p.name}`, href: `/app/projects/${p.id}` }] : []),
          { label: t?.name ?? "Detail Task" },
        ],
      };
    }
    return { title: "Trexo", crumbs: [home] };
  })();

  // Buka project/task dari workspace lain (link notifikasi, pencarian, refresh)
  // → workspace aktif ikut pindah agar sidebar & daftar project konsisten.
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);
  const setActiveWorkspace = useTrexo((s) => s.setActiveWorkspace);
  const pageWorkspaceId = (() => {
    const pm = pathname.match(/^\/app\/projects\/([^/]+)$/);
    const tm = pathname.match(/^\/app\/tasks\/([^/]+)$/);
    const projectId = pm?.[1] ?? (tm ? tasks.find((t) => t.id === tm[1])?.projectId : undefined);
    return projectId ? projects.find((p) => p.id === projectId)?.workspaceId : undefined;
  })();
  useEffect(() => {
    if (pageWorkspaceId && pageWorkspaceId !== activeWorkspaceId) setActiveWorkspace(pageWorkspaceId);
  }, [pageWorkspaceId, activeWorkspaceId, setActiveWorkspace]);

  // Pindahkan fokus ke konten utama saat ganti halaman (pembaca layar).
  useEffect(() => {
    document.getElementById("main")?.focus({ preventScroll: true });
    document.getElementById("main")?.scrollTo({ top: 0 });
  }, [pathname]);

  if (isPending || !user || !bootstrapped) {
    return <ShellSkeleton />;
  }

  return (
    <div className="flex h-[calc(100dvh_-_var(--env-banner-h,0px))] overflow-hidden bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-xl bg-card px-4 py-2 font-semibold shadow-float focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Lewati ke konten
      </a>

      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={nav.title}
          backHref={nav.backHref}
          crumbs={nav.crumbs}
          onSearchClick={() => setSearchOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
        />
        <main id="main" tabIndex={-1} className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain outline-none pb-nav">
          <CrumbLabelContext.Provider value={setCrumbLabel}>
            <div key={pathname} className="animate-fade-in">
              {children}
            </div>
          </CrumbLabelContext.Provider>
        </main>
      </div>

      <MobileNav onMenu={() => setMenuOpen(true)} />
      <MenuSheet open={menuOpen} onClose={() => setMenuOpen(false)} />
      <MobileSearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

/** Skeleton bermerek selama sesi/data dimuat (mencegah layout melompat). */
function ShellSkeleton() {
  return (
    <div className="flex h-[calc(100dvh_-_var(--env-banner-h,0px))] overflow-hidden bg-background" aria-busy="true" aria-label="Memuat">
      <div className="hidden w-[272px] shrink-0 flex-col gap-4 border-r border-sidebar-border bg-sidebar p-4 lg:flex">
        <div className="flex items-center gap-2.5 px-1 py-2">
          <TrexoLogo className="h-9 w-9" />
          <div className="skeleton h-5 w-20 rounded-lg" />
        </div>
        <div className="skeleton h-14 rounded-2xl" />
        <div className="mt-2 space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-10 rounded-xl" />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center gap-3 px-4 lg:h-16 lg:px-8">
          <div className="skeleton h-6 w-32 rounded-lg" />
          <div className="skeleton ml-auto h-10 w-10 rounded-full lg:w-80" />
        </div>
        <div className="flex-1 space-y-5 overflow-hidden p-4 lg:p-8">
          <div className="skeleton h-44 rounded-3xl" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-24 rounded-3xl" />
            ))}
          </div>
          <div className="skeleton h-64 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
