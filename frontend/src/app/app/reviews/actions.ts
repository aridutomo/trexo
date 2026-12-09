"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { APP_URL, sendRereviewEmail, sendReviewRequestEmail, smtpConfigured } from "@/lib/mail";
import { allow } from "@/lib/rate-limit";
import { IS_STAGING } from "@/lib/env";

type Result = { ok: true } | { ok: false; error: string };

/** Kirim link review ke email reviewer. Hanya pemilik review yang bisa. */
export async function sendReviewEmailAction(reviewId: string): Promise<Result> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false, error: "Sesi berakhir, silakan login lagi." };
  if (!allow(`review-mail:${session.user.id}`, 5, 60_000)) {
    return { ok: false, error: "Terlalu sering mengirim email. Coba lagi sebentar." };
  }
  if (!smtpConfigured() && !IS_STAGING) return { ok: false, error: "Email belum dikonfigurasi di server." };

  const res = await fetch(`${process.env.GO_API_URL}/api/v1/reviews/${encodeURIComponent(reviewId)}`, {
    headers: {
      "X-Session-Token": session.session.token,
      ...(process.env.GO_API_KEY ? { "X-Api-Key": process.env.GO_API_KEY } : {}),
    },
    cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return { ok: false, error: "Review tidak ditemukan." };
  const r = (await res.json()) as {
    token: string; title: string; projectName: string; reviewerName: string;
    reviewerEmail?: string; expiresAt: string; total: number; status: string; expired: boolean;
  };
  if (!r.reviewerEmail) return { ok: false, error: "Review ini tidak punya email reviewer." };
  if (r.status !== "open" || r.expired) return { ok: false, error: "Link sudah ditutup / kedaluwarsa. Buka lagi dulu." };

  try {
    await sendReviewRequestEmail({
      to: r.reviewerEmail,
      reviewerName: r.reviewerName,
      ownerName: session.user.name || session.user.email,
      title: r.title,
      projectName: r.projectName,
      taskCount: r.total,
      url: `${APP_URL}/review/${r.token}`,
      expiresAt: r.expiresAt,
    });
  } catch (e) {
    console.error("[mail] gagal kirim review-request:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Gagal mengirim email. Coba lagi atau salin link-nya saja." };
  }
  return { ok: true };
}

/** Kabari reviewer bahwa item sudah diperbaiki & siap dicek ulang. */
export async function sendRereviewEmailAction(reviewId: string, itemId: string, note: string): Promise<Result> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false, error: "Sesi berakhir, silakan login lagi." };
  if (!allow(`review-mail:${session.user.id}`, 10, 60_000)) {
    return { ok: false, error: "Terlalu sering mengirim email. Coba lagi sebentar." };
  }
  const res = await fetch(`${process.env.GO_API_URL}/api/v1/reviews/${encodeURIComponent(reviewId)}`, {
    headers: {
      "X-Session-Token": session.session.token,
      ...(process.env.GO_API_KEY ? { "X-Api-Key": process.env.GO_API_KEY } : {}),
    },
    cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return { ok: false, error: "Review tidak ditemukan." };
  const r = (await res.json()) as {
    token: string; title: string; reviewerName: string; reviewerEmail?: string;
    items: { id: string; taskName: string }[];
  };
  const item = r.items.find((i) => i.id === itemId);
  if (!r.reviewerEmail || !item) return { ok: false, error: "Reviewer tidak punya email." };
  try {
    await sendRereviewEmail({
      to: r.reviewerEmail,
      reviewerName: r.reviewerName,
      ownerName: session.user.name || session.user.email,
      title: r.title,
      taskName: item.taskName,
      note: note.trim().slice(0, 2000),
      url: `${APP_URL}/review/${r.token}`,
    });
  } catch (e) {
    console.error("[mail] gagal kirim rereview:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Status sudah diperbarui, tapi email gagal terkirim. Kirim link-nya manual ya." };
  }
  return { ok: true };
}
