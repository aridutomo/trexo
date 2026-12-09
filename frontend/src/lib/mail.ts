import nodemailer, { type Transporter } from "nodemailer";

/**
 * Pengirim email (kode OTP login) via SMTP. Konfigurasi dari env (runtime):
 *   SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASSWORD,
 *   SMTP_FROM (mis. "Trexo <no-reply@domain.com>"),
 *   SMTP_SECURE ("true" untuk port 465 / TLS langsung; default: otomatis true bila port 465)
 *
 * Di server, nilai ini ada di /home/KAWALI/apps/trexo/<env>/.env.<env>.
 * Bila SMTP belum diisi dan bukan production, kode OTP dicetak ke log server
 * (docker logs <container>) supaya tetap bisa dites lokal.
 */

let transporter: Transporter | null = null;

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

export async function sendLoginOtpEmail(email: string, otp: string, expiresMinutes: number) {
  const isStaging = (process.env.NEXT_PUBLIC_APP_ENV || "").toLowerCase() === "staging";
  const prefix = isStaging ? "[STG] " : "";

  if (!smtpConfigured()) {
    if (process.env.NODE_ENV === "production" && !isStaging) {
      throw new Error("SMTP belum dikonfigurasi (SMTP_HOST / SMTP_FROM kosong)");
    }
    console.warn(`[mail] SMTP belum dikonfigurasi — OTP untuk ${email}: ${otp}`);
    return;
  }

  const code = escapeHtml(otp);
  await getTransporter().sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: `${prefix}Kode masuk Trexo: ${otp}`,
    text:
      `Kode masuk Trexo Anda: ${otp}\n\n` +
      `Kode berlaku ${expiresMinutes} menit. Jangan berikan kode ini kepada siapa pun.\n` +
      `Abaikan email ini jika Anda tidak sedang masuk ke Trexo.`,
    html: `<!doctype html>
<html lang="id"><body style="margin:0;background:#f1f5f9;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:16px;padding:32px">
        <tr><td style="font-size:20px;font-weight:700;color:#1e88e5">Trexo${isStaging ? ' <span style="font-size:11px;background:#fbbf24;color:#451a03;border-radius:4px;padding:2px 6px;vertical-align:middle">STAGING</span>' : ""}</td></tr>
        <tr><td style="padding-top:20px;font-size:15px;line-height:1.6">Gunakan kode berikut untuk masuk ke Trexo:</td></tr>
        <tr><td align="center" style="padding:20px 0">
          <div style="font-size:34px;font-weight:700;letter-spacing:10px;background:#f1f5f9;border-radius:12px;padding:14px 0">${code}</div>
        </td></tr>
        <tr><td style="font-size:13px;line-height:1.6;color:#475569">
          Kode berlaku <b>${expiresMinutes} menit</b>. Jangan berikan kode ini kepada siapa pun, termasuk yang mengaku dari Trexo.<br><br>
          Abaikan email ini jika Anda tidak sedang masuk ke Trexo.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`,
  });
}
