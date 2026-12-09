"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Check, CheckCircle2, Circle, Lock, MessageSquare, PencilLine, Send, ThumbsUp } from "lucide-react";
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

const emptyDraft: Draft = { decision: "", note: "" };
const isLocked = (it: PublicReviewItem) => it.decision !== "pending";

export default function PublicReviewPage() {
  const { token } = useParams<{ token: string }>();
  const [review, setReview] = useState<PublicReview | null>(null);
  const [loadError, setLoadError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ approved: number; revision: number } | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const apply = useCallback((r: PublicReview) => {
    setReview(r);
    setDrafts(Object.fromEntries(r.items.filter((it) => !isLocked(it)).map((it) => [it.itemId, { ...emptyDraft }])));
  }, []);

  useEffect(() => {
    call(token).then(apply).catch((e) => setLoadError(e.message));
  }, [token, apply]);

  // Item yang berubah dibanding data server (hanya ini yang dikirim).
  const changed = useMemo(() => {
    if (!review) return [];
    return review.items.filter((it) => !isLocked(it) && !!drafts[it.itemId]?.decision);
  }, [review, drafts]);

  const setDraft = (id: string, patch: Partial<Draft>) => {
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
      const summary = {
        approved: changed.filter((it) => drafts[it.itemId].decision === "approved").length,
        revision: changed.filter((it) => drafts[it.itemId].decision === "revision").length,
      };
      apply(r);
      setSent(summary);
      setShowDetail(false);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengirim.");
      // kemungkinan sebagian item sudah terkunci (mis. dikirim dari tab lain) -> segarkan
      call(token).then(apply).catch(() => {});
    } finally {
      setSending(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-dvh bg-background">
      <header className="glass-bg sticky top-0 z-20 border-b border-border/60 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <TrexoWordmark className="h-6" />
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Review pekerjaan</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-40 pt-5">{children}</main>
    </div>
  );

  if (loadError) {
    return shell(
      <div className="rounded-[28px] bg-card p-8 text-center shadow-card">
        <p className="text-lg font-bold text-foreground">Link tidak bisa dibuka</p>
        <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
      </div>,
    );
  }
  if (!review)
    return shell(
      <div className="space-y-4" aria-busy="true" aria-label="Memuat">
        <div className="skeleton h-28 rounded-[28px]" />
        <div className="skeleton h-64 rounded-[28px]" />
      </div>,
    );

  if (review.status === "closed" || review.expired) {
    return shell(
      <div className="rounded-[28px] bg-card p-8 text-center shadow-card">
        <p className="text-lg font-bold text-foreground">{review.title}</p>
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

  const done = review.items.filter(isLocked).length;
  const pendingCount = review.items.length - done;
  const waitingFix = review.items.filter((it) => it.decision === "revision").length;

  if (sent && !showDetail) {
    return shell(
      <div className="animate-scale-in rounded-[28px] bg-card px-6 py-10 text-center shadow-card">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 animate-pop"><CheckCircle2 className="h-11 w-11 text-emerald-500" /></span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-foreground">Terima kasih, {review.reviewerName}! 🙏</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Hasil review kamu sudah terkirim ke <b className="text-foreground">{review.ownerName}</b>
          {sent.approved > 0 && <> — <b className="text-emerald-600">{sent.approved} oke</b></>}
          {sent.revision > 0 && <>{sent.approved > 0 ? "," : " —"} <b className="text-amber-600">{sent.revision} perlu revisi</b></>}.
        </p>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          {sent.revision > 0
            ? `Item yang perlu revisi akan dikunci dulu sampai ${review.ownerName} memperbaikinya. Setelah itu kamu bisa cek lagi lewat link yang sama.`
            : pendingCount > 0
              ? `Masih ada ${pendingCount} item yang belum kamu nilai.`
              : "Semua item sudah kamu nilai."}
        </p>
        <Button variant="outline" size="lg" className="mt-7" onClick={() => setShowDetail(true)}>
          {pendingCount > 0 ? "Lanjut menilai item lain" : "Lihat detail review"}
        </Button>
      </div>,
    );
  }

  return shell(
    <>
      <div className="mb-5">
        <p className="text-sm text-muted-foreground">
          Hai <b className="text-foreground">{review.reviewerName}</b> 👋 — <b className="text-foreground">{review.ownerName}</b> minta tolong kamu cek pekerjaan berikut.
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{review.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Project {review.projectName} · {done}/{review.items.length} sudah dinilai · link berlaku sampai {formatDate(review.expiresAt, "d MMM yyyy")}
        </p>
        <p className="mt-4 rounded-2xl bg-card px-4 py-3.5 text-sm leading-relaxed text-muted-foreground shadow-card">
          Untuk tiap item pilih <b className="text-emerald-600">Oke</b> kalau sudah sesuai, atau <b className="text-amber-600">Perlu revisi</b> lalu tulis apa yang harus diperbaiki.
          Setelah dikirim, penilaian terkunci sampai {review.ownerName} menindaklanjutinya. Kamu bisa mengisi sebagian dulu.
        </p>
      </div>

      {pendingCount === 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-3xl bg-sky-50 p-4 text-sm leading-relaxed text-sky-900 dark:bg-sky-500/10 dark:text-sky-200">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            {waitingFix > 0
              ? <><b>Menunggu perbaikan dari {review.ownerName}.</b><br />Item yang kamu minta revisi akan bisa dinilai lagi setelah diperbaiki — buka lagi link ini nanti.</>
              : <><b>Semua item sudah oke. Terima kasih!</b><br />Tidak ada lagi yang perlu kamu lakukan.</>}
          </div>
        </div>
      )}

      <div className="space-y-4">
        {review.items.map((it, idx) => {
          const locked = isLocked(it);
          const d = locked ? { decision: it.decision as Draft["decision"], note: it.note ?? "" } : drafts[it.itemId] ?? emptyDraft;
          const doneSteps = it.steps.filter((s) => s.completed).length;
          return (
            <section
              key={it.itemId}
              id={`item-${it.itemId}`}
              className={cn(
                "rounded-[28px] bg-card p-5 shadow-card ring-2 transition-colors sm:p-6",
                d.decision === "approved" ? "ring-emerald-400/70 dark:ring-emerald-500/40"
                  : d.decision === "revision" ? "ring-amber-400/70 dark:ring-amber-500/40" : "ring-transparent",
              )}
            >
              <div className="flex flex-wrap items-start gap-2">
                <span className="mt-0.5 text-xs font-semibold text-muted-foreground">{idx + 1}.</span>
                <h2 className="min-w-0 flex-1 text-[17px] font-bold leading-snug text-foreground">{it.taskName}</h2>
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
                <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">{it.description}</p>
              )}

              {it.steps.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Langkah ({doneSteps}/{it.steps.length})
                  </p>
                  <ul className="space-y-1">
                    {it.steps.map((s) => (
                      <li key={s.id} className="flex items-start gap-2.5 text-[15px] leading-snug">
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
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400">
                    <MessageSquare className="h-3.5 w-3.5" /> Catatan dari {review.ownerName} ({it.comments.length})
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {it.comments.map((c, i) => (
                      <li key={i} className="rounded-2xl bg-muted px-3.5 py-2.5 text-[15px]">
                        <span className="text-xs text-muted-foreground">{c.authorName} · {formatRelative(c.createdAt)}</span>
                        <p className="whitespace-pre-wrap text-foreground">{c.content}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {locked ? (
                <div className="mt-5 border-t border-border pt-4">
                  <div className={cn(
                    "rounded-2xl px-4 py-3 text-sm",
                    it.decision === "approved"
                      ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200"
                      : "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200",
                  )}>
                    <span className="flex items-center gap-1.5 font-semibold">
                      {it.decision === "approved" ? <ThumbsUp className="h-4 w-4" /> : <PencilLine className="h-4 w-4" />}
                      {it.decision === "approved" ? "Kamu sudah memberi tanda Oke" : "Kamu minta revisi"}
                      {it.decidedAt && <span className="font-normal opacity-70">· {formatRelative(it.decidedAt)}</span>}
                    </span>
                    {it.note && <p className="mt-1 whitespace-pre-wrap">{it.note}</p>}
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5" />
                    {it.decision === "approved"
                      ? "Selesai — tidak perlu dicek lagi."
                      : `Terkunci sampai ${review.ownerName} selesai memperbaiki.`}
                  </p>
                </div>
              ) : (
              <div className="mt-5 border-t border-border pt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft(it.itemId, { decision: "approved" })}
                      className={cn(
                        "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 text-[15px] font-bold transition-all duration-200 active:scale-[0.97]",
                        d.decision === "approved"
                          ? "bg-emerald-500 text-white shadow-[0_8px_20px_-8px_rgb(16_185_129/0.6)]"
                          : "bg-muted text-foreground hover:bg-emerald-50 dark:hover:bg-emerald-500/10",
                      )}
                    >
                      <ThumbsUp className="h-4 w-4" /> Oke
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft(it.itemId, { decision: "revision" })}
                      className={cn(
                        "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 text-[15px] font-bold transition-all duration-200 active:scale-[0.97]",
                        d.decision === "revision"
                          ? "bg-amber-500 text-white shadow-[0_8px_20px_-8px_rgb(245_158_11/0.6)]"
                          : "bg-muted text-foreground hover:bg-amber-50 dark:hover:bg-amber-500/10",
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
                      className="mt-3 w-full rounded-2xl bg-muted/70 px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:bg-card focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Bar kirim */}
      {pendingCount > 0 && (
      <div className="fixed inset-x-0 bottom-0 z-20 px-3 mb-safe">
        <div className="glass mx-auto flex max-w-3xl flex-col gap-2 rounded-[26px] p-3 shadow-float ring-1 ring-black/5 dark:ring-white/10 sm:flex-row sm:items-center sm:pl-5">
          <p role="status" className={cn("flex-1 px-1 text-sm font-medium", error ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground")}>
            {error || (changed.length
              ? `${changed.length} perubahan belum dikirim`
              : "Pilih Oke / Perlu revisi, lalu kirim. Setelah dikirim penilaian tidak bisa diubah.")}
          </p>
          <Button size="lg" onClick={submit} loading={sending} disabled={sending || changed.length === 0}>
            <Send className="h-4 w-4" /> Kirim hasil review
          </Button>
        </div>
      </div>
      )}
    </>,
  );
}
