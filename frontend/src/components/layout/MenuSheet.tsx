"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Building2, Check, LogOut, Moon, Plus, RotateCcw, Settings, UserRound } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "@/components/ui/Avatar";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Switch } from "@/components/ui/Switch";
import { AddWorkspaceModal } from "@/components/project/ProjectModals";
import { useTheme } from "next-themes";
import { useTrexo } from "@/lib/store";
import { useLogout } from "@/hooks/useLogout";

/** Sheet "Menu" (HP): profil, ganti workspace, laporan, pengaturan, tema, keluar. */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const user = useTrexo((s) => s.user);
  const workspaces = useTrexo((s) => s.workspaces);
  const activeWorkspaceId = useTrexo((s) => s.activeWorkspaceId);
  const setActiveWorkspace = useTrexo((s) => s.setActiveWorkspace);
  const addWorkspace = useTrexo((s) => s.addWorkspace);
  const bootstrap = useTrexo((s) => s.bootstrap);
  const logout = useLogout();
  const { resolvedTheme, setTheme } = useTheme();
  const [wsModal, setWsModal] = useState(false);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title="Menu">
        <div className="space-y-5">
          <button
            onClick={() => go("/app/settings")}
            className="pressable flex w-full cursor-pointer items-center gap-3.5 rounded-3xl bg-muted/70 p-4 text-left"
          >
            <Avatar name={user?.name ?? "User"} color={user?.avatarColor} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-bold text-foreground">{user?.name}</span>
              <span className="block truncate text-sm text-muted-foreground">{user?.email}</span>
            </span>
          </button>

          <div>
            <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Workspace</p>
            <ListGroup className="shadow-none ring-1 ring-border/70">
              {workspaces.map((w) => (
                <ListRow
                  key={w.id}
                  icon={w.type === "company" ? <Building2 /> : <UserRound />}
                  iconClassName="text-white"
                  iconStyle={{ backgroundColor: w.color }}
                  label={w.name}
                  sublabel={w.type === "company" ? "Perusahaan" : "Pribadi"}
                  onClick={() => {
                    setActiveWorkspace(w.id);
                    go("/app/dashboard");
                  }}
                >
                  {w.id === activeWorkspaceId && <Check className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-label="Aktif" />}
                </ListRow>
              ))}
              <ListRow icon={<Plus />} iconClassName="bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300" label="Tambah workspace" onClick={() => setWsModal(true)} />
            </ListGroup>
          </div>

          <ListGroup className="shadow-none ring-1 ring-border/70">
            <ListRow icon={<BarChart3 />} iconClassName="bg-violet-500 text-white" label="Laporan" chevron onClick={() => go("/app/report")} />
            <ListRow icon={<Settings />} iconClassName="bg-slate-500 text-white" label="Pengaturan" chevron onClick={() => go("/app/settings")} />
            <ListRow icon={<Moon />} iconClassName="bg-indigo-500 text-white" label="Mode gelap">
              <Switch checked={resolvedTheme === "dark"} onChange={(v) => setTheme(v ? "dark" : "light")} label="Mode gelap" />
            </ListRow>
            <ListRow
              icon={<RotateCcw />}
              iconClassName="bg-sky-500 text-white"
              label="Muat ulang data"
              onClick={() => {
                useTrexo.setState({ bootstrapped: false });
                void bootstrap();
                go("/app/dashboard");
              }}
            />
          </ListGroup>

          <ListGroup className="shadow-none ring-1 ring-border/70">
            <ListRow icon={<LogOut />} iconClassName="bg-rose-500/10 text-rose-600 dark:text-rose-400" label="Keluar" danger onClick={logout} />
          </ListGroup>
        </div>
      </Modal>

      <AddWorkspaceModal
        open={wsModal}
        onClose={() => setWsModal(false)}
        onCreate={async (data) => {
          try {
            await addWorkspace(data);
            setWsModal(false);
            go("/app/dashboard");
          } catch (e) {
            console.error("[trexo] addWorkspace failed:", e);
          }
        }}
      />
    </>
  );
}
