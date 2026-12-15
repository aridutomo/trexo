/**
 * Web Push (notifikasi PWA) — dikirim lewat layanan push browser (FCM / APNs /
 * Mozilla), jadi tetap masuk walau Trexo ditutup atau layar HP mati.
 *
 * Env (runtime, server):
 *   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  → buat sekali: `npx web-push generate-vapid-keys`
 *                                          (JANGAN diganti setelah ada pelanggan: semua
 *                                          langganan lama jadi tidak valid)
 *   VAPID_SUBJECT                        → "mailto:admin@domain" (kontak untuk layanan push)
 *   PUSH_TEST_KEY                        → opsional; mengaktifkan POST /api/push/test ke
 *                                          email mana pun dengan header X-Push-Test-Key.
 *
 * Langganan tersimpan di tabel tr_push_subscription (migrasi Go 000009).
 */
import { createHash } from "node:crypto";
import webpush, { WebPushError, type PushSubscription } from "web-push";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "@/lib/auth";

const IS_STAGING = (process.env.NEXT_PUBLIC_APP_ENV || "").toLowerCase() === "staging";

export const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "";

let configured: boolean | null = null;

export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!VAPID_PUBLIC_KEY || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:no-reply@anaki.id", VAPID_PUBLIC_KEY, priv);
  return (configured = true);
}

export type PushPayload = {
  title: string;
  body: string;
  /** Path dalam aplikasi yang dibuka saat notifikasi di-tap, mis. "/app/tasks/xyz". */
  url?: string;
  /** Notifikasi dengan tag sama menggantikan yang lama (tidak menumpuk). */
  tag?: string;
};

export type SendResult = { sent: number; failed: number; removed: number; devices: number };

const endpointHash = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex");

/** Simpan / perbarui langganan browser milik user (endpoint unik per browser). */
export async function saveSubscription(userId: string, sub: PushSubscription, userAgent?: string | null) {
  await pool.query(
    `INSERT INTO tr_push_subscription (user_id, endpoint_hash, endpoint, p256dh, auth, user_agent, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), endpoint = VALUES(endpoint), p256dh = VALUES(p256dh),
       auth = VALUES(auth), user_agent = VALUES(user_agent), last_error = NULL, is_active = 1`,
    [userId, endpointHash(sub.endpoint), sub.endpoint, sub.keys.p256dh, sub.keys.auth, (userAgent || "").slice(0, 255) || null],
  );
}

export async function removeSubscription(userId: string, endpoint: string) {
  await pool.query(
    "UPDATE tr_push_subscription SET is_active = 0 WHERE endpoint_hash = ? AND user_id = ?",
    [endpointHash(endpoint), userId],
  );
}

/** Kirim notifikasi ke semua perangkat aktif milik user. Tidak melempar error per perangkat. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, removed: 0, devices: 0 };
  if (!pushConfigured()) throw new Error("Web Push belum dikonfigurasi (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY kosong)");

  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id, endpoint, p256dh, auth FROM tr_push_subscription WHERE user_id = ? AND is_active = 1",
    [userId],
  );
  result.devices = rows.length;

  const body = JSON.stringify({
    ...payload,
    title: (IS_STAGING ? "[STG] " : "") + payload.title,
    url: payload.url || "/app/dashboard",
  });

  await Promise.all(
    rows.map(async (r) => {
      try {
        await webpush.sendNotification(
          { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
          body,
          // high = boleh membangunkan HP dari Doze (Android) → masuk walau layar mati.
          { TTL: 60 * 60 * 24, urgency: "high", topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined },
        );
        result.sent++;
        await pool.query("UPDATE tr_push_subscription SET last_success_at = UTC_TIMESTAMP(3), last_error = NULL WHERE id = ?", [r.id]);
      } catch (err) {
        const status = err instanceof WebPushError ? err.statusCode : 0;
        const msg = (err instanceof WebPushError ? `${status} ${err.body}` : String(err)).slice(0, 255);
        // 404/410 = langganan kedaluwarsa / izin dicabut → matikan permanen.
        const gone = status === 404 || status === 410;
        if (gone) result.removed++;
        else result.failed++;
        await pool.query<ResultSetHeader>(
          `UPDATE tr_push_subscription SET last_error = ?${gone ? ", is_active = 0" : ""} WHERE id = ?`,
          [msg, r.id],
        );
        console.warn(`[push] gagal kirim sub=${r.id} user=${userId}: ${msg}`);
      }
    }),
  );
  return result;
}

export async function findUserIdByEmail(email: string): Promise<string | null> {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT id FROM `user` WHERE email = ? LIMIT 1", [email.trim().toLowerCase()]);
  return rows[0]?.id ?? null;
}
