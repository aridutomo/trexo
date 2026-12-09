"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Mail, ExternalLink } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { Badge } from "@/components/ui/Badge";
import { api } from "@/lib/api";
import { STATUS_META, type Task, type ReviewSummary } from "@/lib/types";
import { sendReviewEmailAction } from "@/app/app/reviews/actions";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  tasks: Task[];
}

const EXPIRY_OPTIONS = [3, 7, 14, 30];

export function reviewLink(token: string) {
  return `${window.location.origin}/review/${token}`;
}

/** Salin ke clipboard; fallback textarea untuk konteks non-secure. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function RequestReviewModal({ open, onClose, projectId, projectName, tasks }: Props) {
  const router = useRouter();
  const candidates = useMemo(
    () => tasks.filter((t) => t.status !== "done").sort((a, b) => Number(b.status === "review") - Number(a.status === "review")),
    [tasks],
  );

  const [title, setTitle] = useState("");
  const [reviewerName, setReviewerName] = useState("");
  const [reviewerEmail, setReviewerEmail] = useState("");
  const [days, setDays] = useState(14);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<ReviewSummary | null>(null);
  const [copied, setCopied] = useState(false);
  const [mailState, setMailState] = useState<"idle" | "sending" | "sent">("idle");

  // Reset tiap dibuka; default: centang task berstatus Review.
  useEffect(() => {
    if (!open) return;
    setTitle(`Review ${projectName}`);
    setReviewerName("");
    setReviewerEmail("");
    setDays(14);
    setSelected(new Set(candidates.filter((t) => t.status === "review").map((t) => t.id)));
    setBusy(false);
    setError("");
    setCreated(null);
    setCopied(false);
    setMailState("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const submit = async () => {
    setError("");
    if (!title.trim() || !reviewerName.trim()) return setError("Judul dan nama reviewer wajib diisi.");
    if (selected.size === 0) return setError("Pilih minimal satu task.");
    setBusy(true);
    try {
      const taskIds = candidates.filter((t) => selected.has(t.id)).map((t) => t.id);
      const r = await api.review.create(projectId, {
        title: title.trim(),
        reviewerName: reviewerName.trim(),
        reviewerEmail: reviewerEmail.trim() || undefined,
        taskIds,
        expiresInDays: days,
      });
      setCreated(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat review.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!created) return;
    if (await copyText(reviewLink(created.token))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const sendMail = async () => {
    if (!created) return;
    setMailState("sending");
    setError("");
    const res = await sendReviewEmailAction(created.id);
    if (res.ok) setMailState("sent");
    else {
      setMailState("idle");
      setError(res.error);
    }
  };

  if (created) {
    const link = reviewLink(created.token);
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Link review siap 🎉"
        description={`${created.total} task · berlaku sampai ${new Date(created.expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>Tutup</Button>
            <Button variant="outline" onClick={() => router.push(`/app/reviews/${created.id}`)}>
              <ExternalLink className="h-4 w-4" /> Lihat review
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Kirim link ini ke <b className="text-foreground">{created.reviewerName}</b>. Dia bisa langsung mengisi tanpa
            login. Siapa pun yang memegang link bisa mengisi, jadi kirim lewat jalur pribadi saja.
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Link review"
              className="h-11 min-w-0 flex-1 rounded-xl bg-muted px-3.5 text-sm text-foreground"
            />
            <Button onClick={copy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Tersalin" : "Salin"}
            </Button>
          </div>
          {created.reviewerEmail && (
            <Button variant="outline" className="w-full" onClick={sendMail} loading={mailState === "sending"} disabled={mailState !== "idle"}>
              <Mail className="h-4 w-4" />
              {mailState === "sent" ? `Email terkirim ke ${created.reviewerEmail}` : `Kirim lewat email ke ${created.reviewerEmail}`}
            </Button>
          )}
          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Minta review"
      description="Buat link agar orang tanpa akun Trexo bisa mengecek pekerjaanmu dan memberi tanda Oke / Perlu revisi."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button onClick={submit} loading={busy} disabled={busy}>Buat link ({selected.size} task)</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="Judul review" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Nama reviewer" placeholder="cth. Budi" value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} maxLength={120} />
          <Input
            label="Email reviewer (opsional)"
            type="email"
            placeholder="budi@kantor.com"
            value={reviewerEmail}
            onChange={(e) => setReviewerEmail(e.target.value)}
          />
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-semibold text-foreground">Link berlaku</span>
          <div className="flex flex-wrap gap-2">
            {EXPIRY_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={cn(
                  "h-10 cursor-pointer rounded-full px-4 text-sm font-semibold transition-colors",
                  days === d ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {d} hari
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-foreground">Task yang direview</span>
            {candidates.length > 0 && (
              <button
                type="button"
                className="h-9 cursor-pointer rounded-full px-3 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
                onClick={() =>
                  setSelected(selected.size === candidates.length ? new Set() : new Set(candidates.map((t) => t.id)))
                }
              >
                {selected.size === candidates.length ? "Kosongkan" : "Pilih semua"}
              </button>
            )}
          </div>
          {candidates.length === 0 ? (
            <p className="rounded-2xl bg-muted p-4 text-center text-sm text-muted-foreground">
              Tidak ada task yang belum selesai di project ini.
            </p>
          ) : (
            <div className="scrollbar-thin max-h-72 space-y-0.5 overflow-y-auto rounded-2xl bg-muted/60 p-1.5">
              {candidates.map((t) => (
                <label
                  key={t.id}
                  className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-card"
                  onClick={(e) => {
                    e.preventDefault();
                    toggle(t.id);
                  }}
                >
                  <Checkbox checked={selected.has(t.id)} aria-label={t.name} />
                  <span className="min-w-0 flex-1 truncate text-[15px] text-foreground">{t.name}</span>
                  <Badge tone={t.status === "review" ? "amber" : t.status === "in_progress" ? "blue" : "slate"}>
                    {STATUS_META[t.status].label}
                  </Badge>
                </label>
              ))}
            </div>
          )}
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}
