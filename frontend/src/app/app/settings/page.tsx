"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Mail, Moon, Sun, RotateCcw, LogOut, UserRound, KeyRound, Monitor, Bell, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTrexo } from "@/lib/store";
import { useLogout } from "@/hooks/useLogout";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Switch } from "@/components/ui/Switch";
import { usePush, type PushState } from "@/hooks/usePush";

const THEMES = [
  { value: "light", label: "Terang", icon: Sun },
  { value: "dark", label: "Gelap", icon: Moon },
  { value: "system", label: "Perangkat", icon: Monitor },
] as const;

/** Mini pratinjau tampilan aplikasi untuk tiap tema. */
function ThemePreview({ kind }: { kind: "light" | "dark" | "system" }) {
  const pane = (dark: boolean) => (
    <div className={cn("flex h-full flex-1 flex-col gap-1 p-1.5", dark ? "bg-[#0b0d12]" : "bg-[#f2f4f8]")}>
      <div className={cn("h-1.5 w-2/3 rounded-sm", dark ? "bg-slate-500" : "bg-slate-300")} />
      <div className={cn("flex-1 rounded", dark ? "bg-[#1a1d27]" : "bg-white shadow-sm")}>
        <div className="m-1 h-1 w-1/2 rounded-sm bg-brand-500" />
      </div>
    </div>
  );
  return (
    <div className="flex h-16 w-full overflow-hidden rounded-xl ring-1 ring-black/5 dark:ring-white/10" aria-hidden>
      {kind === "system" ? (
        <>
          {pane(false)}
          {pane(true)}
        </>
      ) : (
        pane(kind === "dark")
      )}
    </div>
  );
}

const PUSH_HINT: Record<PushState, string> = {
  loading: "Memeriksa…",
  unsupported: "Browser ini belum mendukung notifikasi push.",
  "needs-install": "Di iPhone/iPad: tap Bagikan → Tambahkan ke Layar Utama, lalu buka Trexo dari ikon itu.",
  disabled: "Belum diaktifkan di server.",
  denied: "Diblokir. Izinkan notifikasi untuk Trexo di pengaturan browser/HP.",
  off: "Tetap masuk walau Trexo ditutup atau layar mati.",
  on: "Aktif di perangkat ini.",
};

/** Saklar notifikasi push untuk perangkat ini + tombol kirim tes. */
function PushSettings() {
  const push = usePush();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const canToggle = push.state === "on" || push.state === "off";

  const toggle = async (on: boolean) => {
    setMsg(null);
    try {
      if (on) await push.enable();
      else await push.disable();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal mengubah notifikasi." });
    }
  };

  const test = async () => {
    setMsg(null);
    try {
      const r = await push.sendTest();
      setMsg(
        r.sent > 0
          ? { ok: true, text: `Terkirim ke ${r.sent} perangkat. Coba matikan layar, notifikasi tetap masuk.` }
          : { ok: false, text: "Tidak ada perangkat yang menerima. Matikan lalu nyalakan lagi saklarnya." },
      );
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal mengirim tes." });
    }
  };

  return (
    <div>
      <GroupLabel>Notifikasi</GroupLabel>
      <ListGroup>
        <ListRow icon={<Bell />} iconClassName="bg-rose-500 text-white" label="Notifikasi push" sublabel={PUSH_HINT[push.state]}>
          <Switch
            checked={push.state === "on"}
            onChange={(v) => void toggle(v)}
            disabled={!canToggle || push.busy}
            label="Notifikasi push"
          />
        </ListRow>
        {push.state === "on" && (
          <ListRow icon={<Send />} iconClassName="bg-violet-500 text-white" label="Kirim notifikasi tes" sublabel="Ke semua perangkat yang aktif" chevron onClick={() => void test()} />
        )}
      </ListGroup>
      {msg && (
        <p role="status" className={cn("mt-2 px-4 text-xs", msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 mt-1 px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">{children}</p>;
}

export default function SettingsPage() {
  const router = useRouter();
  const user = useTrexo((s) => s.user);
  const bootstrap = useTrexo((s) => s.bootstrap);
  const logout = useLogout();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [reloading, setReloading] = useState(false);
  useEffect(() => setMounted(true), []);

  const provider = user?.authProvider === "google" ? "Google" : "Kode email (OTP)";

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 pt-4 lg:px-8 lg:pt-8">
      {/* Profil */}
      <section className="flex flex-col items-center rounded-3xl bg-card px-5 py-7 text-center shadow-card">
        <Avatar name={user?.name ?? "U"} color={user?.avatarColor} size="lg" className="h-20 w-20 text-2xl" />
        <h2 className="mt-3 text-xl font-extrabold tracking-tight text-foreground">{user?.name}</h2>
        <p className="text-sm text-muted-foreground">{user?.email}</p>
      </section>

      <div>
        <GroupLabel>Akun</GroupLabel>
        <ListGroup>
          <ListRow icon={<UserRound />} iconClassName="bg-brand-600 text-white" label="Nama" value={<span className="block max-w-[11rem] truncate">{user?.name}</span>} />
          <ListRow icon={<Mail />} iconClassName="bg-sky-500 text-white" label="Email" value={<span className="block max-w-[11rem] truncate">{user?.email}</span>} />
          <ListRow icon={<KeyRound />} iconClassName="bg-emerald-500 text-white" label="Cara masuk" value={provider} />
        </ListGroup>
      </div>

      <div>
        <GroupLabel>Tampilan</GroupLabel>
        <ListGroup>
          <div className="p-3" role="radiogroup" aria-label="Tema tampilan">
            <div className="grid grid-cols-3 gap-2.5">
              {THEMES.map((t) => {
                const on = mounted && theme === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setTheme(t.value)}
                    className={cn(
                      "flex cursor-pointer flex-col items-center gap-2 rounded-2xl p-2 pb-2.5 transition-all duration-200 ease-out active:scale-[0.97]",
                      on ? "bg-brand-50 ring-2 ring-brand-500 dark:bg-brand-500/10" : "ring-1 ring-border hover:bg-muted/60"
                    )}
                  >
                    <ThemePreview kind={t.value} />
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
                      <t.icon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 px-1 text-xs text-muted-foreground">
              {mounted && theme === "system"
                ? `Mengikuti pengaturan perangkat (sekarang ${resolvedTheme === "dark" ? "gelap" : "terang"}).`
                : "Pilih Perangkat agar tema berganti otomatis mengikuti HP/komputer."}
            </p>
          </div>
        </ListGroup>
      </div>

      <PushSettings />

      <div>
        <GroupLabel>Data</GroupLabel>
        <ListGroup>
          <ListRow icon={<RotateCcw />} iconClassName="bg-amber-500 text-white" label="Muat ulang data" sublabel="Ambil ulang semua data dari server" chevron onClick={() => setConfirmReset(true)} />
        </ListGroup>
      </div>

      <ListGroup>
        <ListRow icon={<LogOut />} iconClassName="bg-rose-500/10 text-rose-600 dark:text-rose-400" label="Keluar" danger onClick={logout} />
      </ListGroup>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Muat ulang data?"
        description="Semua data diambil ulang dari server. Perubahan yang belum tersimpan akan hilang."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Batal</Button>
            <Button
              loading={reloading}
              onClick={() => {
                setReloading(true);
                useTrexo.setState({ bootstrapped: false });
                void bootstrap().finally(() => {
                  setReloading(false);
                  setConfirmReset(false);
                  router.replace("/app/dashboard");
                });
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Muat ulang
            </Button>
          </>
        }
      >
        <span className="sr-only">Konfirmasi muat ulang</span>
      </Modal>
    </div>
  );
}
