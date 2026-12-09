"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { allow } from "@/lib/rate-limit";

// NOTE on cookies: the nextCookies() plugin in src/lib/auth.ts reads/writes
// the session cookie via Next's cookies() API, so these server actions set
// the cookie automatically — no manual header handling needed.

export type AuthMode = "login" | "register";
export type ActionResult = { ok: true } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOO_MANY = "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.";

async function clientIp() {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

async function findUser(email: string) {
  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findUserByEmail(email);
  return found?.user as ({ is_active?: boolean | number } & Record<string, unknown>) | undefined;
}

/**
 * Langkah 1: kirim kode OTP ke email.
 *  - mode "login"    → email harus sudah terdaftar
 *  - mode "register" → email belum terdaftar, nama wajib
 */
export async function sendOtpAction(mode: AuthMode, rawEmail: string, rawName = ""): Promise<ActionResult> {
  const email = rawEmail.trim().toLowerCase();
  const name = rawName.trim();

  if (!EMAIL_RE.test(email)) return { ok: false, error: "Email tidak valid." };
  if (mode === "register" && name.length < 2) return { ok: false, error: "Nama minimal 2 karakter." };

  // Maks 3 kode/menit per IP, dan per email maks 1 per 30 detik & 6 per jam.
  const ip = await clientIp();
  if (
    !allow(`otp-ip:${ip}`, 3, 60_000) ||
    !allow(`otp-email-burst:${email}`, 1, 30_000) ||
    !allow(`otp-email-hour:${email}`, 6, 3_600_000)
  ) {
    return { ok: false, error: TOO_MANY };
  }

  try {
    const user = await findUser(email);
    if (mode === "login" && !user) {
      return { ok: false, error: "Email belum terdaftar. Silakan daftar terlebih dahulu." };
    }
    if (mode === "register" && user) {
      return { ok: false, error: "Email sudah terdaftar. Silakan masuk." };
    }
    if (user && (user.is_active === false || user.is_active === 0)) {
      return { ok: false, error: "Akun Anda dinonaktifkan." };
    }

    await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" }, headers: await headers() });
    return { ok: true };
  } catch (err) {
    console.error("[sendOtp]", err);
    const msg = err instanceof Error ? err.message : "";
    if (/too many|rate/i.test(msg)) {
      return { ok: false, error: TOO_MANY };
    }
    return { ok: false, error: "Gagal mengirim kode. Coba lagi beberapa saat lagi." };
  }
}

/** Langkah 2: verifikasi kode OTP → buat sesi (dan akun baru bila mendaftar). */
export async function verifyOtpAction(rawEmail: string, rawOtp: string, rawName = ""): Promise<ActionResult> {
  const email = rawEmail.trim().toLowerCase();
  const otp = rawOtp.replace(/\D/g, "");
  const name = rawName.trim();

  if (!EMAIL_RE.test(email)) return { ok: false, error: "Email tidak valid." };
  if (otp.length !== 6) return { ok: false, error: "Kode terdiri dari 6 angka." };
  if (!allow(`verify-ip:${await clientIp()}`, 10, 60_000)) return { ok: false, error: TOO_MANY };

  try {
    // headers diteruskan supaya sesi mencatat IP & perangkat (dipakai email "selamat datang kembali").
    await auth.api.signInEmailOTP({
      body: { email, otp, ...(name ? { name } : {}) },
      headers: await headers(),
    });
    return { ok: true };
  } catch (err) {
    console.error("[verifyOtp]", err);
    const msg = err instanceof Error ? err.message : "";
    if (/too many attempts/i.test(msg)) {
      return { ok: false, error: "Terlalu banyak percobaan. Minta kode baru." };
    }
    if (/expired/i.test(msg)) {
      return { ok: false, error: "Kode sudah kedaluwarsa. Minta kode baru." };
    }
    const user = await findUser(email).catch(() => undefined);
    if (user && (user.is_active === false || user.is_active === 0)) {
      return { ok: false, error: "Akun Anda dinonaktifkan." };
    }
    return { ok: false, error: "Kode salah. Periksa kembali email Anda." };
  }
}

export async function signOutAction() {
  try {
    // signOut has requireHeaders: true — without headers it can't read the
    // session cookie, so the session is never revoked and the cookie stays.
    // That makes the /login proxy bounce the user back to /app/dashboard.
    await auth.api.signOut({ headers: await headers() });
  } catch {
    /* ignore — client navigates to /login regardless */
  }
}
