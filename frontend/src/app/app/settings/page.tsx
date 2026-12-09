"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Mail, Moon, RotateCcw, LogOut, UserRound, KeyRound, Monitor } from "lucide-react";
import { useTrexo } from "@/lib/store";
import { useLogout } from "@/hooks/useLogout";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Switch } from "@/components/ui/Switch";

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
      <section className="flex flex-col items-center rounded-[28px] bg-card px-5 py-7 text-center shadow-card">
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
          <ListRow icon={<Moon />} iconClassName="bg-indigo-500 text-white" label="Mode gelap" sublabel={mounted && theme === "system" ? "Mengikuti perangkat" : undefined}>
            <Switch
              checked={mounted && resolvedTheme === "dark"}
              onChange={(v) => setTheme(v ? "dark" : "light")}
              label="Mode gelap"
            />
          </ListRow>
          <ListRow icon={<Monitor />} iconClassName="bg-slate-500 text-white" label="Ikuti perangkat">
            <Switch checked={mounted && theme === "system"} onChange={(v) => setTheme(v ? "system" : resolvedTheme ?? "light")} label="Tema mengikuti perangkat" />
          </ListRow>
        </ListGroup>
      </div>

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
