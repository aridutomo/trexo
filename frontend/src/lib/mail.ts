import nodemailer, { type Transporter } from "nodemailer";

/**
 * Email transaksional Trexo via SMTP. Konfigurasi dari env (runtime):
 *   SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASSWORD,
 *   SMTP_FROM (mis. "Trexo <no-reply@domain.com>"),
 *   SMTP_SECURE ("true" untuk port 465 / TLS langsung; default: otomatis true bila port 465)
 *
 * Di server, nilai ini ada di /home/KAWALI/apps/trexo/<env>/.env.<env>.
 * Bila SMTP belum diisi dan bukan production, isi email (termasuk kode OTP)
 * dicetak ke log server (docker logs <container>) supaya tetap bisa dites.
 *
 * Email:
 *  - sendLoginOtpEmail     → kode masuk 6 angka
 *  - sendWelcomeEmail      → setelah daftar (OTP / Google)
 */

let transporter: Transporter | null = null;

const IS_STAGING = (process.env.NEXT_PUBLIC_APP_ENV || "").toLowerCase() === "staging";
const SUBJECT_PREFIX = IS_STAGING ? "[STG] " : "";
export const APP_URL = process.env.BETTER_AUTH_URL || "https://trexo.anaki.id";

export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || 587);
  const secureEnv = (process.env.SMTP_SECURE || "").toLowerCase();
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: secureEnv ? secureEnv === "true" : port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" }
      : undefined,
  });
  return transporter;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function firstName(name?: string | null) {
  const n = (name || "").trim().split(/\s+/)[0];
  return n || "kamu";
}

/** Kerangka HTML email yang sama untuk semua jenis email. `body` sudah berupa HTML aman. */
function layout(body: string) {
  const badge = IS_STAGING
    ? ' <span style="font-size:11px;background:#fbbf24;color:#451a03;border-radius:4px;padding:2px 6px;vertical-align:middle">STAGING</span>'
    : "";
  return `<!doctype html>
<html lang="id"><body style="margin:0;background:#f1f5f9;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border-radius:16px;padding:32px">
        <tr><td style="font-size:20px;font-weight:700;color:#1e88e5">Trexo${badge}</td></tr>
        <tr><td style="padding-top:20px;font-size:15px;line-height:1.65">${body}</td></tr>
      </table>
      <p style="max-width:460px;font-size:11px;color:#94a3b8;line-height:1.5;margin:16px auto 0">
        Email otomatis dari Trexo — nggak perlu dibalas ya.
      </p>
    </td></tr>
  </table>
</body></html>`;
}

function button(href: string, label: string) {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#1e88e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:10px;padding:11px 20px">${escapeHtml(label)}</a>`;
}

async function send(to: string, subject: string, text: string, html: string) {
  if (!smtpConfigured()) {
    if (process.env.NODE_ENV === "production" && !IS_STAGING) {
      throw new Error("SMTP belum dikonfigurasi (SMTP_HOST / SMTP_FROM kosong)");
    }
    console.warn(`[mail] SMTP belum dikonfigurasi — ke ${to} | ${subject}\n${text}`);
    return;
  }
  await getTransporter().sendMail({ from: process.env.SMTP_FROM, to, subject: SUBJECT_PREFIX + subject, text, html });
}

/** Kirim di background: login tidak menunggu SMTP, error cukup dicatat. */
export function sendInBackground(label: string, p: Promise<unknown>) {
  p.catch((err) => console.error(`[mail] gagal kirim ${label}:`, err instanceof Error ? err.message : err));
}

// ── Kode OTP ─────────────────────────────────────────────────────────────

export async function sendLoginOtpEmail(email: string, otp: string, expiresMinutes: number) {
  if (!smtpConfigured() && (IS_STAGING || process.env.NODE_ENV !== "production")) {
    console.warn(`[mail] SMTP belum dikonfigurasi — OTP untuk ${email}: ${otp}`);
    return;
  }
  const code = escapeHtml(otp);
  await send(
    email,
    `Kode masuk Trexo: ${otp}`,
    `Kode masuk Trexo kamu: ${otp}\n\n` +
      `Berlaku ${expiresMinutes} menit. Jangan kasih kode ini ke siapa pun ya.\n` +
      `Kalau kamu nggak lagi masuk ke Trexo, abaikan aja email ini.`,
    layout(`Ini kode buat masuk ke Trexo:
      <div style="margin:20px 0;text-align:center;font-size:34px;font-weight:700;letter-spacing:10px;background:#f1f5f9;border-radius:12px;padding:14px 0">${code}</div>
      <span style="font-size:13px;color:#475569">Berlaku <b>${expiresMinutes} menit</b>. Jangan kasih kode ini ke siapa pun ya — termasuk yang ngaku-ngaku dari Trexo.<br><br>
      Kalau kamu nggak lagi masuk ke Trexo, abaikan aja email ini.</span>`),
  );
}

// ── Selamat datang (daftar) ──────────────────────────────────────────────

export async function sendWelcomeEmail(email: string, name?: string | null) {
  const n = escapeHtml(firstName(name));
  await send(
    email,
    "Selamat datang di Trexo! 🎉",
    `Hai ${firstName(name)}!\n\n` +
      `Akun Trexo kamu udah jadi. Sekarang kamu bisa bikin workspace, project, dan task, ` +
      `terus pantau progresnya lewat Kanban.\n\nMulai di sini: ${APP_URL}/app/dashboard\n\n` +
      `Kalau kamu nggak merasa daftar di Trexo, abaikan aja email ini.\n\nSalam,\nTim Trexo`,
    layout(`<b>Hai ${n}! 👋</b><br><br>
      Akun Trexo kamu udah jadi. Sekarang kamu bisa bikin <b>workspace</b>, <b>project</b>, dan <b>task</b>,
      terus pantau progresnya lewat Kanban — semua di satu tempat.<br><br>
      ${button(`${APP_URL}/app/dashboard`, "Buka Trexo")}<br><br>
      <span style="font-size:13px;color:#475569">Tips: buat satu workspace dulu, isi project-nya, lalu pecah jadi task kecil-kecil biar progresnya kelihatan.</span><br><br>
      <span style="font-size:13px;color:#475569">Kalau kamu nggak merasa daftar di Trexo, abaikan aja email ini.</span><br><br>
      Salam,<br>Tim Trexo`),
  );
}

// ── Review eksternal ─────────────────────────────────────────────────────

/** Ke reviewer: undangan mengecek pekerjaan lewat link (tanpa akun). */
export async function sendReviewRequestEmail(opts: {
  to: string;
  reviewerName: string;
  ownerName: string;
  title: string;
  projectName: string;
  taskCount: number;
  url: string;
  expiresAt: string;
}) {
  const exp = new Date(opts.expiresAt).toLocaleDateString("id-ID", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta",
  });
  const n = firstName(opts.reviewerName);
  await send(
    opts.to,
    `${opts.ownerName} minta tolong review: ${opts.title}`,
    `Hai ${n}!\n\n` +
      `${opts.ownerName} minta tolong kamu cek ${opts.taskCount} pekerjaan di project "${opts.projectName}".\n` +
      `Tinggal buka link ini, lalu tandai tiap item "Oke" atau "Perlu revisi" (kasih catatan ya):\n\n` +
      `${opts.url}\n\nNggak perlu daftar atau login. Link berlaku sampai ${exp}.\n\nMakasih banyak!\nTrexo`,
    layout(`<b>Hai ${escapeHtml(n)}! 👋</b><br><br>
      <b>${escapeHtml(opts.ownerName)}</b> minta tolong kamu cek <b>${opts.taskCount} pekerjaan</b>
      di project <b>${escapeHtml(opts.projectName)}</b>:<br>
      <div style="margin:14px 0;padding:12px 14px;background:#f1f5f9;border-radius:10px;font-weight:600">${escapeHtml(opts.title)}</div>
      Tinggal buka link di bawah, lalu tandai tiap item <b>Oke</b> atau <b>Perlu revisi</b> (kasih catatan biar jelas apa yang perlu dibenerin).<br><br>
      ${button(opts.url, "Mulai review")}<br><br>
      <span style="font-size:13px;color:#475569">Nggak perlu daftar atau login. Link berlaku sampai <b>${escapeHtml(exp)}</b>.
      Jangan teruskan link ini ke orang lain ya — siapa pun yang pegang link bisa ngisi review.</span><br><br>
      Makasih banyak!`),
  );
}

/** Ke pemilik: reviewer baru saja mengirim hasil review. */
export async function sendReviewFeedbackEmail(opts: {
  to: string;
  ownerName: string;
  reviewerName: string;
  title: string;
  approved: number;
  revision: number;
  url: string;
}) {
  const parts = [
    opts.approved ? `${opts.approved} oke` : "",
    opts.revision ? `${opts.revision} perlu revisi` : "",
  ].filter(Boolean).join(", ");
  const subject = opts.revision
    ? `${opts.reviewerName} minta revisi: ${opts.title}`
    : `${opts.reviewerName} bilang oke: ${opts.title}`;
  await send(
    opts.to,
    subject,
    `Hai ${firstName(opts.ownerName)}!\n\n${opts.reviewerName} baru aja ngisi review "${opts.title}": ${parts}.\n\n` +
      `Lihat detailnya: ${opts.url}\n\nTrexo`,
    layout(`<b>Hai ${escapeHtml(firstName(opts.ownerName))}!</b><br><br>
      <b>${escapeHtml(opts.reviewerName)}</b> baru aja ngisi review <b>${escapeHtml(opts.title)}</b>:<br>
      <div style="margin:14px 0;padding:12px 14px;background:${opts.revision ? "#fef3c7" : "#d1fae5"};border-radius:10px;font-weight:600">${escapeHtml(parts)}</div>
      ${opts.revision ? "Ada yang perlu dibenerin — cek catatannya ya." : "Semua yang dinilai udah oke — siap publish ke production 🚀"}<br><br>
      ${button(opts.url, "Lihat hasil review")}`),
  );
}

/** Ke reviewer: pemilik sudah memperbaiki item, mohon dicek ulang. */
export async function sendRereviewEmail(opts: {
  to: string;
  reviewerName: string;
  ownerName: string;
  title: string;
  taskName: string;
  note: string;
  url: string;
}) {
  const n = firstName(opts.reviewerName);
  await send(
    opts.to,
    `Sudah diperbaiki, tolong cek lagi: ${opts.taskName}`,
    `Hai ${n}!\n\n${opts.ownerName} sudah memperbaiki "${opts.taskName}" (${opts.title}) sesuai catatanmu.\n` +
      (opts.note ? `Pesan: ${opts.note}\n` : "") +
      `\nTolong cek lagi ya: ${opts.url}\n\nMakasih!\nTrexo`,
    layout(`<b>Hai ${escapeHtml(n)}!</b><br><br>
      <b>${escapeHtml(opts.ownerName)}</b> sudah memperbaiki <b>${escapeHtml(opts.taskName)}</b> sesuai catatanmu.
      ${opts.note ? `<div style="margin:14px 0;padding:12px 14px;background:#e0f2fe;border-radius:10px;white-space:pre-wrap">${escapeHtml(opts.note)}</div>` : "<br><br>"}
      Tolong cek lagi ya — kasih <b>Oke</b> kalau sudah sesuai, atau <b>Perlu revisi</b> lagi kalau masih ada yang kurang.<br><br>
      ${button(opts.url, "Cek ulang")}<br><br>Makasih!`),
  );
}

/** Ke reviewer: pengingat otomatis — link akan ditutup, masih ada item yang belum dinilai. */
export async function sendReviewReminderEmail(opts: {
  to: string;
  reviewerName: string;
  ownerName: string;
  title: string;
  projectName: string;
  pending: number;
  url: string;
  expiresAt: Date;
}) {
  const exp = opts.expiresAt.toLocaleString("id-ID", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }) + " WIB";
  const n = firstName(opts.reviewerName);
  const owner = opts.ownerName || "Pemilik project";
  await send(
    opts.to,
    `Pengingat: link review "${opts.title}" ditutup besok`,
    `Hai ${n}!\n\nSekadar mengingatkan, ${owner} masih menunggu review kamu untuk "${opts.title}" ` +
      `(project "${opts.projectName}"). Masih ada ${opts.pending} item yang belum dinilai.\n\n` +
      `Link review akan ditutup ${exp}:\n${opts.url}\n\nMakasih banyak!\nTrexo`,
    layout(`<b>Hai ${escapeHtml(n)}! ⏰</b><br><br>
      Sekadar mengingatkan, <b>${escapeHtml(owner)}</b> masih menunggu review kamu untuk:
      <div style="margin:14px 0;padding:12px 14px;background:#f1f5f9;border-radius:10px;font-weight:600">${escapeHtml(opts.title)}
        <div style="font-weight:400;font-size:13px;color:#475569;margin-top:2px">Project ${escapeHtml(opts.projectName)}</div></div>
      Masih ada <b>${opts.pending} item</b> yang belum dinilai. Link review akan <b>ditutup ${escapeHtml(exp)}</b>.<br><br>
      ${button(opts.url, "Lanjutkan review")}<br><br>
      <span style="font-size:13px;color:#475569">Nggak perlu daftar atau login — cukup tandai tiap item <b>Oke</b> atau <b>Perlu revisi</b>.</span><br><br>
      Makasih banyak!`),
  );
}
