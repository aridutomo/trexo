"use client";

import { useState } from "react";
import { Building2, Check, UserRound } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input, Textarea, labelBase } from "@/components/ui/Input";
import { COLOR_PRESETS, PROJECT_ICONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { WorkspaceType } from "@/lib/types";

// ---------------------------------------------------------------
// Modal: Tambah Workspace
// ---------------------------------------------------------------
export function AddWorkspaceModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; type: WorkspaceType; color: string }) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<WorkspaceType>("personal");
  const [color, setColor] = useState(COLOR_PRESETS[0]);

  const submit = () => {
    if (!name.trim()) return;
    onCreate({ name: name.trim(), type, color });
    setName("");
    setType("personal");
    setColor(COLOR_PRESETS[0]);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tambah Workspace"
      description="Pisahkan pekerjaan pribadi dan perusahaan."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} disabled={!name.trim()}>
            Buat Workspace
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="Nama Workspace" placeholder="cth. PT Sinar Teknologi" value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <label className={labelBase}>Tipe</label>
          <div className="grid grid-cols-2 gap-2">
            {([
              { v: "personal", label: "Pribadi", icon: <UserRound className="h-4 w-4" /> },
              { v: "company", label: "Perusahaan", icon: <Building2 className="h-4 w-4" /> },
            ] as const).map((o) => (
              <button
                key={o.v}
                onClick={() => setType(o.v)}
                className={cn(
                  "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl text-sm font-semibold ring-1 ring-inset transition-colors",
                  type === o.v
                    ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500 dark:bg-brand-500/15 dark:text-brand-300"
                    : "text-muted-foreground ring-input hover:bg-muted"
                )}
              >
                {o.icon}
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <ColorPicker value={color} onChange={setColor} />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------
// Modal: Tambah Project
// ---------------------------------------------------------------
export function AddProjectModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; description: string; icon: string; color: string }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState(PROJECT_ICONS[0]);
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [iconOpen, setIconOpen] = useState(false);

  const submit = () => {
    if (!name.trim()) return;
    onCreate({ name: name.trim(), description: description.trim(), icon, color });
    setName("");
    setDescription("");
    setIcon(PROJECT_ICONS[0]);
    setColor(COLOR_PRESETS[0]);
    setIconOpen(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tambah Project"
      description="Project mengelompokkan task-task terkait."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} disabled={!name.trim()}>
            Buat Project
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="flex gap-3">
            <div>
              <label className={labelBase}>Ikon</label>
              <button
                type="button"
                onClick={() => setIconOpen((v) => !v)}
                className={cn(
                  "flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl bg-muted text-2xl ring-1 ring-inset transition-colors sm:h-11 sm:w-11",
                  iconOpen ? "ring-2 ring-brand-500" : "ring-input hover:bg-muted/70"
                )}
                aria-label="Pilih ikon"
              >
                {icon}
              </button>
            </div>
            <div className="flex-1">
              <Input label="Nama Project" placeholder="cth. Dashboard Analitik" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
          {iconOpen && (
            <div className="mt-3 grid grid-cols-6 gap-1.5 rounded-2xl bg-muted p-2 sm:grid-cols-8">
              {PROJECT_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => {
                    setIcon(ic);
                    setIconOpen(false);
                  }}
                  className={cn(
                    "flex h-11 w-full cursor-pointer items-center justify-center rounded-xl text-xl transition-colors",
                    ic === icon ? "bg-card shadow-card ring-2 ring-brand-500" : "hover:bg-card"
                  )}
                >
                  {ic}
                </button>
              ))}
            </div>
          )}
        </div>
        <Textarea label="Deskripsi (opsional)" rows={2} placeholder="Tujuan project ini…" value={description} onChange={(e) => setDescription(e.target.value)} />
        <ColorPicker label="Warna" value={color} onChange={setColor} />
      </div>
    </Modal>
  );
}

export function ColorPicker({
  value,
  onChange,
  label = "Warna aksen",
}: {
  value: string;
  onChange: (c: string) => void;
  label?: string;
}) {
  return (
    <div>
      <label className={labelBase}>{label}</label>
      <div className="flex flex-wrap gap-2.5">
        {COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Warna ${c}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={cn(
              "flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-95",
              value === c && "ring-2 ring-offset-2 ring-offset-card"
            )}
            style={{ backgroundColor: c, boxShadow: value === c ? `0 0 0 2px ${c}` : undefined }}
          >
            {value === c && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
          </button>
        ))}
      </div>
    </div>
  );
}
