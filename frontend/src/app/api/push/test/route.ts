import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { allow } from "@/lib/rate-limit";
import { findUserIdByEmail, pushConfigured, sendPushToUser } from "@/lib/push";

/**
 * Kirim notifikasi push percobaan.
 *
 * 1) Dari aplikasi (login): kirim ke semua perangkat milik user sendiri.
 *      POST /api/push/test            body opsional: { title, body, url }
 *
 * 2) Dari luar (curl/Postman), hanya bila env PUSH_TEST_KEY di-set:
 *      POST /api/push/test
 *      X-Push-Test-Key: <PUSH_TEST_KEY>
 *      { "email": "user@contoh.com", "title": "...", "body": "...", "url": "/app/dashboard" }
 *
 * Balasan: { sent, failed, removed, devices }. devices = 0 → user belum
 * mengaktifkan notifikasi di perangkat mana pun (Pengaturan → Notifikasi push).
 */
type Body = { email?: string; title?: string; body?: string; url?: string };

function keyMatches(given: string | null): boolean {
  const expected = process.env.PUSH_TEST_KEY;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const clip = (s: unknown, n: number) => (typeof s === "string" ? s.trim().slice(0, n) : "");

export async function POST(req: Request) {
  if (!pushConfigured()) return Response.json({ error: "Notifikasi push belum diaktifkan di server." }, { status: 503 });
  const body = ((await req.json().catch(() => null)) as Body | null) ?? {};

  let userId: string | null;
  const testKey = req.headers.get("x-push-test-key");
  if (testKey !== null) {
    if (!keyMatches(testKey)) return Response.json({ error: "Kunci tes salah atau tidak aktif." }, { status: 403 });
    if (!body.email) return Response.json({ error: "Field 'email' wajib diisi." }, { status: 400 });
    userId = await findUserIdByEmail(body.email);
    if (!userId) return Response.json({ error: "User dengan email itu tidak ditemukan." }, { status: 404 });
  } else {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
    userId = session.user.id;
  }

  if (!allow(`push-test:${userId}`, 10, 60_000)) {
    return Response.json({ error: "Terlalu sering. Coba lagi sebentar." }, { status: 429 });
  }

  const url = clip(body.url, 255);
  const result = await sendPushToUser(userId, {
    title: clip(body.title, 120) || "Tes notifikasi Trexo 🦖",
    body: clip(body.body, 500) || `Notifikasi push berhasil masuk (${new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" })} WIB).`,
    url: url.startsWith("/") && !url.startsWith("//") ? url : "/app/dashboard",
    tag: "trexo-test",
  });
  return Response.json(result);
}
