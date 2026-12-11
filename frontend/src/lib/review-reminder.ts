/**
 * Worker pengingat review.
 *
 * Tiap 15 menit mencari link review yang:
 *   - masih terbuka (status open, aktif) dan belum kedaluwarsa,
 *   - akan ditutup dalam 24 jam ke depan,
 *   - punya email reviewer,
 *   - masih punya item yang menunggu penilaian reviewer (decision = 'pending'),
 *   - dibuat > 12 jam lalu (link berumur 1 hari tidak langsung diingatkan),
 *   - belum pernah diingatkan untuk masa berlaku ini (reminder_sent_at IS NULL;
 *     backend mengosongkannya lagi saat masa berlaku diperpanjang).
 * lalu mengirim satu email pengingat ke reviewer.
 *
 * Aman bila ada lebih dari satu instance: tiap link "diklaim" dengan UPDATE
 * bersyarat sebelum email dikirim; bila kirim gagal, klaim dilepas agar dicoba lagi.
 */
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "@/lib/auth";
import { APP_URL, sendReviewReminderEmail } from "@/lib/mail";

const INTERVAL_MS = 15 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 60 * 1000;

let started = false;
let running = false;

export async function runReviewReminders(): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT r.review_id, r.token, r.title, r.reviewer_name, r.reviewer_email, r.expires_at,
            p.name AS project_name, u.name AS owner_name, COUNT(i.item_id) AS pending
       FROM tr_review r
       JOIN ms_project p ON p.project_id = r.project_id
       JOIN tr_review_item i ON i.review_id = r.review_id AND i.is_active = 1 AND i.decision = 'pending'
       LEFT JOIN \`user\` u ON u.id = r.owner_id
      WHERE r.is_active = 1
        AND r.status = 'open'
        AND r.reminder_sent_at IS NULL
        AND r.reviewer_email IS NOT NULL AND r.reviewer_email <> ''
        AND r.expires_at > UTC_TIMESTAMP(3)
        AND r.expires_at <= UTC_TIMESTAMP(3) + INTERVAL 24 HOUR
        AND r.created_time <= UTC_TIMESTAMP(3) - INTERVAL 12 HOUR
      GROUP BY r.review_id, r.token, r.title, r.reviewer_name, r.reviewer_email, r.expires_at, p.name, u.name
      LIMIT 50`,
  );

  let sent = 0;
  for (const r of rows) {
    const [claim] = await pool.query<ResultSetHeader>(
      "UPDATE tr_review SET reminder_sent_at = UTC_TIMESTAMP(3) WHERE review_id = ? AND reminder_sent_at IS NULL",
      [r.review_id],
    );
    if (claim.affectedRows !== 1) continue; // sudah diambil instance lain
    try {
      await sendReviewReminderEmail({
        to: r.reviewer_email,
        reviewerName: r.reviewer_name,
        ownerName: r.owner_name || "",
        title: r.title,
        projectName: r.project_name,
        pending: Number(r.pending),
        url: `${APP_URL}/review/${r.token}`,
        expiresAt: new Date(r.expires_at),
      });
      sent++;
      console.info(`[review-reminder] terkirim review=${r.review_id} pending=${r.pending}`);
    } catch (err) {
      await pool.query("UPDATE tr_review SET reminder_sent_at = NULL WHERE review_id = ?", [r.review_id]);
      console.error(`[review-reminder] gagal kirim review=${r.review_id}:`, err instanceof Error ? err.message : err);
    }
  }
  return sent;
}

async function tick() {
  if (running) return;
  running = true;
  try {
    await runReviewReminders();
  } catch (err) {
    console.error("[review-reminder] error:", err instanceof Error ? err.message : err);
  } finally {
    running = false;
  }
}

export function startReviewReminderWorker() {
  if (started) return;
  started = true;
  console.info("[review-reminder] worker aktif (cek tiap 15 menit)");
  setTimeout(() => {
    void tick();
    setInterval(() => void tick(), INTERVAL_MS).unref();
  }, FIRST_RUN_DELAY_MS).unref();
}
