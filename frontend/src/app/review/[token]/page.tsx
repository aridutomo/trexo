"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Check, CheckCircle2, Circle, MessageSquare, PencilLine, Send, ThumbsUp } from "lucide-react";
import { TrexoWordmark } from "@/components/brand/TrexoLogo";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DECISION_META, STATUS_META, type PublicReview, type PublicReviewItem } from "@/lib/types";
import { cn, formatDate, formatRelative } from "@/lib/utils";

type Draft = { decision: "approved" | "revision" | ""; note: string };

async function call(token: string, init?: RequestInit): Promise<PublicReview> {
  const res = await fetch(`/api/public/review/${encodeURIComponent(token)}`, {
    ...init,
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message || "Terjadi kesalahan, coba lagi.");
  return json as PublicReview;
}

function draftFrom(it: PublicReviewItem): Draft {
  return { decision: it.decision === "pending" ? "" : it.decision, note: it.note ?? "" };
}

export default function PublicReviewPage() {
  const { token } = useParams<{ token: string }>();
  const [review, setReview] = useState<PublicReview | null>(null);
  const [loadError, setLoadError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const apply = useCallback((r: PublicReview) => {
    setReview(r);
    setDrafts(Object.fromEntries(r.items.map((it) => [it.itemId, draftFrom(it)])));
  }, []);

  useEffect(() => {
    call(token).then(apply).catch((e) => setLoadError(e.message));
  }, [token, apply]);

  // Item yang berubah dibanding data server (hanya ini yang dikirim).
  const changed = useMemo(() => {
    if (!review) return [];
    return review.items.filter((it) => {
      const d = drafts[it.itemId];
      if (!d || !d.decision) return false;
      const o = draftFrom(it);
      return d.decision !== o.decision || d.note.trim() !== o.note.trim();
    });
  }, [review, drafts]);

  const setDraft = (id: string, patch: Partial<Draft>) => {
    setSent(false);
    setDrafts((ds) => ({ ...ds, [id]: { ...ds[id], ...patch } }));
  };

  const submit = async () => {
    setError("");
    const missing = changed.find((it) => drafts[it.itemId].decision === "revision" && !drafts[it.itemId].note.trim());
    if (missing) {
      setError(`Tulis catatan untuk "${missing.taskName}" supaya jelas apa yang perlu diperbaiki.`);
      document.getElementById(`item-${missing.itemId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSending(true);
    try {
      const r = await call(token, {
        method: "POST",
        body: JSON.stringify({
          decisions: changed.map((it) => ({
            itemId: it.itemId,
            decision: drafts[it.itemId].decision,
            note: drafts[it.itemId].note.trim(),
          })),
        }),
      });
      apply(r);
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengirim.");
    } finally {
      setSending(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <TrexoWordmark className="h-6" />
          <span className="text-xs text-muted-foreground">Review pekerjaan</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-32">{children}</main>
    </div>
  );

  if (loadError) {
    return shell(
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-lg font-semibold text-foreground">Link tidak bisa dibuka</p>
        <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
      </div>,
    );
  }
  if (!review) return shell(<p className="text-sm text-muted-foreground">Memuat…</p>);

  if (review.status === "closed" || review.expired) {
    return shell(
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-lg font-semibold text-foreground">{review.title}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {review.expired
            ? `Link ini sudah kedaluwarsa (${formatDate(review.expiresAt, "d MMM yyyy")}).`
            : "Link ini sudah ditutup oleh pemiliknya."}{" "}
          Kalau masih perlu mengisi, minta link baru ke {review.ownerName}.
        </p>
        {review.lastSubmittedAt && <p className="mt-3 text-xs text-muted-foreground">Terakhir kamu isi {formatRelative(review.lastSubmittedAt)}. Terima kasih!</p>}
      </div>,
    );
  }

  const done = review.items.filter((it) => it.decision !== "pending").length;

  return shell(
    <>
      <div className="mb-5">
        <p className="text-sm text-muted-foreground">
          Hai <b className="text-foreground">{review.reviewerName}</b> 👋 — <b className="text-foreground">{review.ownerName}</b> minta tolong kamu cek pekerjaan berikut.
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{review.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Project {review.projectName} · {done}/{review.items.length} sudah dinilai · link berlaku sampai {formatDate(review.expiresAt, "d MMM yyyy")}
        </p>
        <p className="mt-3 rounded-xl bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
          Untuk tiap item pilih <b className="text-emerald-600">Oke</b> kalau sudah sesuai, atau <b className="text-amber-600">Perlu revisi</b> lalu tulis apa yang harus diperbaiki.
          Kamu bisa mengisi sebagian dulu, lalu kembali lagi lewat link yang sama.
        </p>
      </div>

      {sent && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <b>Terima kasih! Hasil review sudah terkirim.</b>
            <br />
            {review.ownerName} sudah dapat notifikasinya. Kamu masih bisa mengubah penilaian selama link ini aktif.
          </div>
        </div>
      )}

      <div className="space-y-4">
        {review.items.map((it, idx) => {
          const d = drafts[it.itemId] ?? draftFrom(it);
          const doneSteps = it.steps.filter((s) => s.completed).length;
          return (
            <section
              key={it.itemId}
              id={`item-${it.itemId}`}
              className={cn(
                "rounded-2xl border bg-card p-5 shadow-card transition-colors",
                d.decision === "approved" ? "border-emerald-300 dark:border-emerald-500/40"
                  : d.decision === "revision" ? "border-amber-300 dark:border-amber-500/40" : "border-border",
              )}
            >
              <div className="flex flex-wrap items-start gap-2">
                <span className="mt-0.5 text-xs font-semibold text-muted-foreground">{idx + 1}.</span>
                <h2 className="min-w-0 flex-1 text-base font-semibold text-foreground">{it.taskName}</h2>
                <Badge tone={DECISION_META[it.decision].tone} dot>{DECISION_META[it.decision].label}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Status: {STATUS_META[it.taskStatus].label}</p>

              {it.round > 1 && it.decision === "pending" && (
                <div className="mt-3 rounded-xl bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900 dark:bg-sky-500/10 dark:text-sky-200">
                  <b>Sudah diperbaiki — mohon dicek ulang.</b>
                  {it.ownerNote && <span className="mt-0.5 block whitespace-pre-wrap">{it.ownerNote}</span>}
                </div>
              )}

              {it.description && (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{it.description}</p>
              )}

              {it.steps.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Langkah ({doneSteps}/{it.steps.length})
                  </p>
                  <ul className="space-y-1">
                    {it.steps.map((s) => (
                      <li key={s.id} className="flex items-start gap-2 text-sm">
                        {s.completed
                          ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                        <span className={cn(s.completed ? "text-foreground" : "text-muted-foreground")}>{s.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {it.comments.length > 0 && (
                <details className="mt-4 group">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
                    <MessageSquare className="h-3.5 w-3.5" /> Catatan dari {review.ownerName} ({it.comments.length})
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {it.comments.map((c, i) => (
                      <li key={i} className="rounded-xl bg-muted px-3 py-2 text-sm">
                        <span className="text-xs text-muted-foreground">{c.authorName} · {formatRelative(c.createdAt)}</span>
                        <p className="whitespace-pre-wrap text-foreground">{c.content}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="mt-5 border-t border-border pt-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft(it.itemId, { decision: "approved" })}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                      d.decision === "approved"
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-input text-foreground hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10",
                    )}
                  >
                    <ThumbsUp className="h-4 w-4" /> Oke
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft(it.itemId, { decision: "revision" })}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                      d.decision === "revision"
                        ? "border-amber-500 bg-amber-500 text-white"
                        : "border-input text-foreground hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10",
                    )}
                  >
                    <PencilLine className="h-4 w-4" /> Perlu revisi
                  </button>
                </div>
                {d.decision && (
                  <textarea
                    value={d.note}
                    onChange={(e) => setDraft(it.itemId, { note: e.target.value })}
                    maxLength={2000}
                    rows={d.decision === "revision" ? 4 : 2}
                    placeholder={d.decision === "revision"
                      ? "Apa yang perlu diperbaiki? (wajib)"
                      : "Catatan tambahan (opsional)"}
                    className="mt-3 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Bar kirim */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
          <p className={cn("flex-1 text-sm", error ? "text-rose-600" : "text-muted-foreground")}>
            {error || (changed.length
              ? `${changed.length} perubahan belum dikirim`
              : done === review.items.length ? "Semua item sudah dinilai 👍" : "Pilih Oke / Perlu revisi pada tiap item")}
          </p>
          <Button onClick={submit} loading={sending} disabled={sending || changed.length === 0}>
            <Send className="h-4 w-4" /> Kirim hasil review
          </Button>
        </div>
      </div>
    </>,
  );
}
