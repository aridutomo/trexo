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
 *  - sendWelcomeBackEmail  → setiap login lagi (OTP / Google)
 */

let transporter: Transporter | null = null;

const IS_STAGING = (process.env.NEXT_PUBLIC_APP_ENV || "").toLowerCase() === "staging";
const SUBJECT_PREFIX = IS_STAGING ? "[STG] " : "";
const APP_URL = process.env.BETTER_AUTH_URL || "https://trexo.anaki.id";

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

// ── Selamat datang kembali (login lagi) ──────────────────────────────────

export type LoginInfo = { ip?: string | null; userAgent?: string | null; at?: Date };

/** "Chrome di Windows" dari user-agent (cukup kasar, untuk info di email). */
export function describeDevice(ua?: string | null) {
  if (!ua) return "Perangkat tidak dikenal";
  const browser =
    /Edg\//.test(ua) ? "Edge" :
    /OPR\/|Opera/.test(ua) ? "Opera" :
    /SamsungBrowser/.test(ua) ? "Samsung Internet" :
    /Firefox\//.test(ua) ? "Firefox" :
    /Chrome\//.test(ua) ? "Chrome" :
    /Safari\//.test(ua) ? "Safari" :
    /curl|wget|python|node/i.test(ua) ? "Aplikasi/skrip" : "Browser";
  const os =
    /Windows/.test(ua) ? "Windows" :
    /iPhone|iPad|iPod/.test(ua) ? "iOS" :
    /Android/.test(ua) ? "Android" :
    /Mac OS X|Macintosh/.test(ua) ? "macOS" :
    /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} di ${os}` : browser;
}

function formatWib(d: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d) + " WIB";
}

export async function sendWelcomeBackEmail(email: string, name: string | null | undefined, info: LoginInfo) {
  const fn = firstName(name);
  const when = formatWib(info.at ?? new Date());
  const device = describeDevice(info.userAgent);
  const ip = info.ip || "-";
  await send(
    email,
    "Selamat datang kembali di Trexo 👋",
    `Hai ${fn}, selamat datang kembali!\n\n` +
      `Kamu barusan masuk ke Trexo:\n- Waktu: ${when}\n- Perangkat: ${device}\n- IP: ${ip}\n\n` +
      `Lanjut kerja di sini: ${APP_URL}/app/dashboard\n\n` +
      `Bukan kamu? Segera amankan email kamu (ganti password & aktifkan verifikasi 2 langkah) — ` +
      `soalnya masuk ke Trexo butuh akses ke email atau akun Google kamu. ` +
      `Terus kabari admin Trexo biar sesi yang mencurigakan diputus.\n\nSalam,\nTim Trexo`,
    layout(`<b>Hai ${escapeHtml(fn)}, selamat datang kembali! 👋</b><br><br>
      Seneng lihat kamu lagi. Kamu barusan masuk ke Trexo:
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 18px;font-size:13px;background:#f8fafc;border-radius:10px;padding:12px 14px;width:100%">
        <tr><td style="color:#64748b;padding:3px 12px 3px 0;white-space:nowrap">Waktu</td><td style="padding:3px 0">${escapeHtml(when)}</td></tr>
        <tr><td style="color:#64748b;padding:3px 12px 3px 0;white-space:nowrap">Perangkat</td><td style="padding:3px 0">${escapeHtml(device)}</td></tr>
        <tr><td style="color:#64748b;padding:3px 12px 3px 0;white-space:nowrap">IP</td><td style="padding:3px 0">${escapeHtml(ip)}</td></tr>
      </table>
      ${button(`${APP_URL}/app/dashboard`, "Lanjut kerja")}<br><br>
      <span style="font-size:13px;color:#475569"><b>Bukan kamu?</b> Segera amankan email kamu (ganti password &amp; aktifkan
      verifikasi 2 langkah) — soalnya masuk ke Trexo butuh akses ke email atau akun Google kamu.
      Terus kabari admin Trexo biar sesi yang mencurigakan diputus.</span><br><br>
      Salam,<br>Tim Trexo`),
  );
}
