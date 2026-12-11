"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Check, Copy, Mail, Lock, Unlock, CalendarPlus, Trash2, RotateCcw, CircleCheckBig, ExternalLink,
} from "lucide-react";
import { api } from "@/lib/api";
import { useTrexo } from "@/lib/store";
import { DECISION_META, STATUS_META, type ReviewDetail, type ReviewItem } from "@/lib/types";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Input";
import { reviewStateBadge } from "@/components/review/ReviewBadges";
import { copyText, reviewLink } from "@/components/review/RequestReviewModal";
import { sendRereviewEmailAction, sendReviewEmailAction } from "../actions";
import { Checkbox } from "@/components/ui/Checkbox";
import { useCrumbLabel } from "@/components/layout/Breadcrumbs";
import { cn, formatDate, formatRelative } from "@/lib/utils";

const ACTION_LABEL = {
  approved: "memberi tanda Oke",
  revision: "minta revisi",
  rereview_requested: "minta review ulang",
} as const;

export default function ReviewDetailPage() {
  const { reviewId } = useParams<{ reviewId: string }>();
  const router = useRouter();
  const updateTask = useTrexo((s) => s.updateTask);
  const tasks = useTrexo((s) => s.tasks);

  const [review, setReview] = useState<ReviewDetail | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState("");
  const [rereview, setRereview] = useState<ReviewItem | null>(null);
  useCrumbLabel(review?.title);
  const [rereviewNote, setRereviewNote] = useState("");
  const [rereviewMail, setRereviewMail] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(() => {
    api.review.get(reviewId).then(setReview).catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat"));
  }, [reviewId]);
  useEffect(load, [load]);

  const run = async (key: string, fn: () => Promise<ReviewDetail | void>, ok?: string) => {
    setBusy(key);
    setMsg("");
    setError("");
    try {
      const r = await fn();
      if (r) setReview(r);
      if (ok) setMsg(ok);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal");
    } finally {
      setBusy("");
    }
  };

  if (error && !review) {
    return (
      <div className="px-4 pt-8 text-center">
        <p className="text-sm text-rose-600">{error}</p>
        <Link href="/app/reviews" className="mt-3 inline-block text-sm text-brand-600 hover:underline">Kembali</Link>
      </div>
    );
  }
  if (!review)
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 pt-4 lg:px-8 lg:pt-8" aria-busy="true" aria-label="Memuat">
        <div className="skeleton h-24 rounded-3xl" />
        <div className="skeleton h-40 rounded-3xl" />
        <div className="skeleton h-64 rounded-3xl" />
      </div>
    );

  const link = reviewLink(review.token);
  const isOpen = review.status === "open" && !review.expired;
  // status task terkini: utamakan store (sudah diupdate lokal), fallback data review.
  const taskStatus = (it: ReviewItem) => tasks.find((t) => t.id === it.taskId)?.status ?? it.taskStatus;

  return (
    <div className="px-4 pt-4 lg:px-8 lg:pt-8">
      <div className="mx-auto max-w-4xl space-y-5">

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">{review.title}</h2>
            {reviewStateBadge(review)}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {review.projectName} · reviewer <b className="text-foreground">{review.reviewerName}</b>
            {review.reviewerEmail && <> ({review.reviewerEmail})</>} · berlaku sampai {formatDate(review.expiresAt, "d MMM yyyy HH:mm")}
          </p>
          {review.reminderSentAt ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Pengingat otomatis terkirim ke reviewer {formatRelative(review.reminderSentAt)}.
            </p>
          ) : review.reviewerEmail && review.status === "open" && !review.expired && review.pending > 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Kalau belum direview, reviewer otomatis diingatkan lewat email 24 jam sebelum link ditutup.
            </p>
          ) : null}
        </div>

        {/* Link */}
        <Card>
          <CardBody className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={link}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Link review"
                className={cn("h-11 min-w-0 flex-1 rounded-xl bg-muted px-3.5 text-sm text-foreground", !isOpen && "line-through opacity-60")}
              />
              <Button
                onClick={async () => {
                  if (await copyText(link)) {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }
                }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Tersalin" : "Salin"}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {review.reviewerEmail && (
                <Button
                  size="sm" variant="outline" disabled={!isOpen || !!busy} loading={busy === "mail"}
                  onClick={() =>
                    run("mail", async () => {
                      const r = await sendReviewEmailAction(review.id);
                      if (!r.ok) throw new Error(r.error);
                    }, `Email terkirim ke ${review.reviewerEmail}`)
                  }
                >
                  <Mail className="h-3.5 w-3.5" /> Kirim email
                </Button>
              )}
              {review.status === "open" ? (
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("st", () => api.review.update(review.id, { status: "closed" }), "Link ditutup — reviewer tidak bisa mengisi lagi.")}>
                  <Lock className="h-3.5 w-3.5" /> Tutup link
                </Button>
              ) : (
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("st", () => api.review.update(review.id, { status: "open" }), "Link dibuka lagi.")}>
                  <Unlock className="h-3.5 w-3.5" /> Buka link
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("ext", () => api.review.update(review.id, { extendDays: 7 }), "Masa berlaku diperpanjang 7 hari dari sekarang.")}>
                <CalendarPlus className="h-3.5 w-3.5" /> Perpanjang 7 hari
              </Button>
              <Button size="sm" variant="ghost" className="text-rose-600" disabled={!!busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Hapus
              </Button>
            </div>
            {msg && <p className="text-sm text-emerald-600">{msg}</p>}
            {error && <p className="text-sm text-rose-600">{error}</p>}
          </CardBody>
        </Card>

        {/* Item */}
        <Card>
          <CardHeader>
            <h3 className="text-[15px] font-bold text-foreground">
              Task ({review.approved}/{review.total} oke)
            </h3>
          </CardHeader>
          <div className="divide-y divide-border/70">
            {review.items.map((it) => {
              const st = taskStatus(it);
              return (
                <div key={it.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/app/tasks/${it.taskId}`} className="font-medium text-foreground hover:underline">
                        {it.taskName}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <Badge tone={DECISION_META[it.decision].tone} dot>{DECISION_META[it.decision].label}</Badge>
                        <span>Status task: {STATUS_META[st].label}</span>
                        {it.round > 1 && <span>· putaran {it.round}</span>}
                        {it.decidedAt && <span>· {formatRelative(it.decidedAt)}</span>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {it.decision === "approved" && st !== "done" && (
                        <Button
                          size="sm" disabled={!!busy} loading={busy === `done-${it.id}`}
                          onClick={() => run(`done-${it.id}`, async () => {
                            await updateTask(it.taskId, { status: "done" });
                            setReview((r) => r && { ...r, items: r.items.map((x) => (x.id === it.id ? { ...x, taskStatus: "done" } : x)) });
                          }, `"${it.taskName}" ditandai Done.`)}
                          title="Setelah publish ke production"
                        >
                          <CircleCheckBig className="h-3.5 w-3.5" /> Tandai Done
                        </Button>
                      )}
                      {it.decision === "revision" && (
                        <Button size="sm" variant="outline" disabled={!!busy} onClick={() => { setRereview(it); setRereviewNote(""); setRereviewMail(true); }}>
                          <RotateCcw className="h-3.5 w-3.5" /> Sudah diperbaiki
                        </Button>
                      )}
                      <Link href={`/app/tasks/${it.taskId}`}>
                        <Button size="sm" variant="ghost" aria-label="Buka task"><ExternalLink className="h-4 w-4" /></Button>
                      </Link>
                    </div>
                  </div>
                  {it.note && (
                    <div className={cn(
                      "mt-3 whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm",
                      it.decision === "revision" ? "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200" : "bg-muted text-foreground",
                    )}>
                      <span className="mb-0.5 block text-xs font-semibold opacity-70">Catatan {review.reviewerName}</span>
                      {it.note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Riwayat */}
        <Card>
          <CardHeader><h3 className="text-[15px] font-bold text-foreground">Riwayat</h3></CardHeader>
          <CardBody>
            {review.feedback.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada aktivitas dari reviewer.</p>
            ) : (
              <ol className="space-y-3">
                {review.feedback.map((f) => (
                  <li key={f.id} className="flex gap-3 text-sm">
                    <span className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      f.action === "approved" ? "bg-emerald-500" : f.action === "revision" ? "bg-amber-500" : "bg-sky-500",
                    )} />
                    <div className="min-w-0">
                      <p className="text-foreground">
                        <b>{f.actorName}</b> {ACTION_LABEL[f.action]} · <span className="text-muted-foreground">{f.taskName}</span>
                      </p>
                      {f.note && <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">“{f.note}”</p>}
                      <p className="text-xs text-muted-foreground">{formatRelative(f.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>
      </div>

      <Modal
        open={!!rereview}
        onClose={() => setRereview(null)}
        title="Minta review ulang"
        description={rereview ? `"${rereview.taskName}" akan kembali berstatus Menunggu agar ${review.reviewerName} mengecek lagi.` : ""}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRereview(null)}>Batal</Button>
            <Button
              loading={busy === "rr"}
              onClick={async () => {
                const it = rereview!;
                const mail = rereviewMail && !!review.reviewerEmail;
                await run("rr", async () => {
                  const r = await api.review.rereview(review.id, it.id, rereviewNote);
                  setReview(r);
                  if (mail) {
                    const m = await sendRereviewEmailAction(review.id, it.id, rereviewNote);
                    if (!m.ok) throw new Error(m.error);
                  }
                }, mail ? `"${it.taskName}" dikirim ulang — ${review.reviewerName} sudah dikabari lewat email.` : `"${it.taskName}" dikirim ulang untuk direview. Kabari ${review.reviewerName} untuk membuka link-nya lagi.`);
                setRereview(null);
              }}
            >
              Minta review ulang
            </Button>
          </>
        }
      >
        <Textarea
          label="Catatan untuk reviewer (opsional)"
          placeholder="cth. Range tanggal sudah bisa lintas bulan, coba cek lagi ya"
          value={rereviewNote}
          onChange={(e) => setRereviewNote(e.target.value)}
          rows={3}
        />
        {review.reviewerEmail && (
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-foreground" onClick={(e) => { e.preventDefault(); setRereviewMail((v) => !v); }}>
            <Checkbox checked={rereviewMail} aria-label="Kabari lewat email" />
            Kabari {review.reviewerName} lewat email ({review.reviewerEmail})
          </label>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Kalau link sudah ditutup, link otomatis dibuka lagi.</p>
      </Modal>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        size="sm"
        title="Hapus review?"
        description="Link akan mati dan seluruh riwayat penilaian ikut terhapus. Task tidak ikut terhapus."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Batal</Button>
            <Button variant="danger" onClick={() => run("del", async () => { await api.review.remove(review.id); router.push("/app/reviews"); })}>
              Hapus
            </Button>
          </>
        }
      >
        <span />
      </Modal>
    </div>
  );
}
