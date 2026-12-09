import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2";
import { pool } from "@/lib/auth";
import { APP_URL, sendInBackground, sendReviewFeedbackEmail } from "@/lib/mail";
import { allow } from "@/lib/rate-limit";

// Proxy PUBLIK untuk halaman reviewer (/review/<token>) — tanpa sesi login.
// Akses dibatasi oleh token rahasia di URL; Go memvalidasi token & status link.
// Setelah reviewer mengirim penilaian, pemilik juga diberi email (best-effort).

const GO_API_URL = process.env.GO_API_URL as string;
const GO_API_KEY = process.env.GO_API_KEY;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;

type Ctx = { params: Promise<{ token: string }> };

function ip(req: NextRequest) {
  return (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

function json(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export async function GET(req: NextRequest, ctx: Ctx) {
  if (!allow(`review-get:${ip(req)}`, 60, 60_000)) return json(429, "RATE_LIMIT", "Terlalu banyak permintaan, coba lagi sebentar.");
  return forward(req, ctx);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!allow(`review-post:${ip(req)}`, 10, 60_000) || !allow(`review-post-t:${token}`, 20, 60_000)) {
    return json(429, "RATE_LIMIT", "Terlalu banyak kiriman, coba lagi sebentar.");
  }
  return forward(req, ctx);
}

async function forward(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!TOKEN_RE.test(token)) return json(404, "NOT_FOUND", "Link review tidak ditemukan.");
  if (!GO_API_URL) return json(500, "INTERNAL", "GO_API_URL is not configured.");

  const init: RequestInit = {
    method: req.method,
    headers: { "Content-Type": "application/json", ...(GO_API_KEY ? { "X-Api-Key": GO_API_KEY } : {}) },
    cache: "no-store",
  };
  if (req.method === "POST") {
    const body = await req.text();
    if (body.length > 200_000) return json(413, "VALIDATION", "Kiriman terlalu besar.");
    init.body = body;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${GO_API_URL}/api/public/reviews/${encodeURIComponent(token)}`, init);
  } catch {
    return json(502, "UPSTREAM", "Server sedang tidak bisa dihubungi.");
  }
  const body = await upstream.text();

  if (req.method === "POST" && upstream.ok) {
    const approved = Number(upstream.headers.get("X-Review-Changed-Approved") || 0);
    const revision = Number(upstream.headers.get("X-Review-Changed-Revision") || 0);
    if (approved + revision > 0) sendInBackground("review-feedback", notifyOwner(token, approved, revision));
  }

  return new Response(body, {
    status: upstream.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function notifyOwner(token: string, approved: number, revision: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT r.review_id, r.title, r.reviewer_name, u.email, u.name FROM tr_review r JOIN `user` u ON u.id = r.owner_id WHERE r.token = ? LIMIT 1",
    [token],
  );
  const r = rows[0];
  if (!r?.email) return;
  await sendReviewFeedbackEmail({
    to: r.email,
    ownerName: r.name || "",
    reviewerName: r.reviewer_name,
    title: r.title,
    approved,
    revision,
    url: `${APP_URL}/app/reviews/${r.review_id}`,
  });
}
