import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { createPool } from "mysql2/promise";
import { sendInBackground, sendLoginOtpEmail, sendWelcomeBackEmail, sendWelcomeEmail } from "@/lib/mail";

// better-auth connects to the shared MySQL database DIRECTLY (the connection
// string). The Golang backend reads the `session` table from this same DB.
// timezone:"Z" is required by better-auth for consistent UTC storage; charset
// utf8mb4 supports emoji. We parse DATABASE_URL so it stays a single env var
// (mysql://user:pass@host:port/db).
function mysqlPoolFromURL(url: string) {
  const u = new URL(url);
  return createPool({
    host: u.hostname,
    port: Number(u.port) || 3306,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
    timezone: "Z",
    charset: "utf8mb4",
  });
}

const pool = mysqlPoolFromURL(process.env.DATABASE_URL as string);

/** Masa berlaku kode OTP login (menit). */
export const OTP_EXPIRES_MINUTES = 10;

/** Google aktif hanya bila client ID & secret diisi (runtime env). */
export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,

  // Login hanya lewat kode OTP email atau Google — tanpa password.
  emailAndPassword: { enabled: false },

  socialProviders: googleEnabled
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID as string,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
          prompt: "select_account",
        },
      }
    : {},

  // Satu email = satu akun: login Google & OTP dengan email yang sama masuk ke akun yang sama.
  account: {
    accountLinking: { enabled: true, trustedProviders: ["google", "email-otp"] },
  },

  // Gerbang is_active untuk SEMUA metode login (OTP & Google): sesi tidak dibuat
  // bila user dinonaktifkan.
  databaseHooks: {
    user: {
      create: {
        // Daftar baru (OTP maupun Google) -> email "Selamat datang di Trexo".
        after: async (user) => {
          sendInBackground("welcome", sendWelcomeEmail(user.email, user.name));
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const [rows] = await pool.query("SELECT is_active FROM `user` WHERE id = ? LIMIT 1", [session.userId]);
          const row = (rows as { is_active: number | boolean | null }[])[0];
          if (row && (row.is_active === 0 || row.is_active === false)) {
            throw new APIError("FORBIDDEN", { message: "Akun dinonaktifkan" });
          }
          return { data: session };
        },
        // Login lagi -> email "Selamat datang kembali" (dilewati untuk sesi pertama
        // setelah daftar, karena user baru sudah dapat email selamat datang).
        after: async (session) => {
          const [rows] = await pool.query(
            "SELECT email, name, createdAt FROM `user` WHERE id = ? LIMIT 1",
            [session.userId],
          );
          const u = (rows as { email: string; name: string | null; createdAt: Date | string }[])[0];
          if (!u) return;
          const ageMs = Date.now() - new Date(u.createdAt).getTime();
          if (ageMs < 2 * 60 * 1000) return;
          sendInBackground(
            "welcome-back",
            sendWelcomeBackEmail(u.email, u.name, {
              ip: session.ipAddress,
              userAgent: session.userAgent,
              at: new Date(),
            }),
          );
        },
      },
    },
  },

  // Batasi permintaan: kode OTP maks 3x/menit per IP (cegah spam inbox & habisnya
  // kuota SMTP), verifikasi kode maks 10x/menit. IP asli dari nginx (X-Forwarded-For).
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/email-otp/send-verification-otp": { window: 60, max: 3 },
      "/sign-in/email-otp": { window: 60, max: 10 },
    },
  },

  // Trexo-specific columns added to the "user" table.
  user: {
    additionalFields: {
      avatar_color: {
        type: "string",
        required: false,
        defaultValue: "#1e88e5",
        input: true, // settable at sign-up
      },
      phone_number: {
        type: "string",
        required: false,
        input: true,
      },
      is_active: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false, // users cannot set their own active flag
      },
    },
  },

  // IMPORTANT: must be the LAST plugin. Lets server actions (signInEmail /
  // signOut) read/write the session cookie via Next's cookies() API.
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: OTP_EXPIRES_MINUTES * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp, type }) {
        if (type !== "sign-in") return;
        await sendLoginOtpEmail(email, otp, OTP_EXPIRES_MINUTES);
      },
    }),
    nextCookies(),
  ],
});
