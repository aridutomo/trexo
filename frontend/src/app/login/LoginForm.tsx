"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, ArrowRight, ArrowLeft, User as UserIcon, CheckCircle2, KanbanSquare, BarChart3, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { TrexoLogo, TrexoWordmarkLight } from "@/components/brand/TrexoLogo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { EnvBadge } from "@/components/layout/EnvBadge";
import { authClient } from "@/lib/auth-client";
import { sendOtpAction, verifyOtpAction, type AuthMode } from "./actions";

const highlights = [
  { icon: KanbanSquare, text: "Kanban drag & drop ala Jira untuk alur kerja visual" },
  { icon: CheckCircle2, text: "Steps checklist dengan progress otomatis" },
  { icon: BarChart3, text: "Reporting + export Excel dalam satu klik" },
];

const RESEND_SECONDS = 60;

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function LoginForm({ googleEnabled, initialError }: { googleEnabled: boolean; initialError?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | undefined>(initialError);
  const [info, setInfo] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === "otp") otpRef.current?.focus();
  }, [step]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setStep("email");
    setOtp("");
    setError(undefined);
    setInfo(undefined);
  }

  async function requestOtp() {
    setPending(true);
    setError(undefined);
    setInfo(undefined);
    const res = await sendOtpAction(mode, email, name);
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setStep("otp");
    setOtp("");
    setCooldown(RESEND_SECONDS);
    setInfo(`Kode 6 angka sudah dikirim ke ${email.trim().toLowerCase()}. Periksa juga folder spam.`);
  }

  async function verifyOtp(code: string) {
    setPending(true);
    setError(undefined);
    const res = await verifyOtpAction(email, code, mode === "register" ? name : "");
    if (!res.ok) {
      setPending(false);
      setError(res.error);
      return;
    }
    router.replace("/app/dashboard");
    router.refresh();
  }

  async function signInWithGoogle() {
    setGooglePending(true);
    setError(undefined);
    const { error: err } = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/app/dashboard",
      newUserCallbackURL: "/app/dashboard",
      errorCallbackURL: "/login?error=google",
    });
    if (err) {
      setGooglePending(false);
      setError("Login Google gagal. Coba lagi.");
    }
  }

  const title =
    step === "otp" ? "Masukkan kode" : mode === "login" ? "Selamat datang kembali" : "Buat akun baru";
  const subtitle =
    step === "otp"
      ? "Kami mengirim kode masuk ke email Anda."
      : mode === "login"
        ? "Masuk untuk melanjutkan ke workspace Anda."
        : "Daftar untuk mulai mengatur pekerjaan Anda.";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Panel brand */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(55% 55% at 15% 12%, rgba(59,130,246,0.55) 0%, transparent 60%), radial-gradient(45% 45% at 88% 28%, rgba(96,165,250,0.35) 0%, transparent 55%), radial-gradient(60% 60% at 70% 95%, rgba(37,99,235,0.50) 0%, transparent 60%)",
          }}
        />
        <div
          className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full opacity-30 blur-3xl"
          style={{ background: "rgba(147,197,253,0.55)" }}
        />
        <div className="relative">
          <TrexoWordmarkLight />
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Atur pekerjaan pribadi &amp; perusahaan dalam satu tempat.
          </h1>
          <p className="mt-4 text-base text-slate-300">
            Trexo menyatukan workspace, project, dan task dengan Kanban yang ringan serta
            reporting yang siap diekspor.
          </p>
          <ul className="mt-8 space-y-3.5">
            {highlights.map((h) => (
              <li key={h.text} className="flex items-start gap-3 text-sm text-slate-200">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <h.icon className="h-4 w-4 text-brand-300" />
                </span>
                {h.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative text-xs text-slate-400">
          © {new Date().getFullYear()} Trexo. Dibuat untuk produktivitas.
        </div>
      </div>

      {/* Panel form */}
      <div className="relative flex w-full flex-col items-center justify-center px-6 py-16 lg:w-1/2">
        <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
          <EnvBadge />
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <TrexoLogo className="h-12 w-12" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">{title}</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>

          {step === "email" ? (
            <>
              {googleEnabled && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="mt-7 w-full"
                    onClick={signInWithGoogle}
                    loading={googlePending}
                    disabled={pending}
                  >
                    {!googlePending && <GoogleIcon />}
                    {mode === "login" ? "Masuk dengan Google" : "Daftar dengan Google"}
                  </Button>
                  <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    atau dengan email
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}

              <form
                className={googleEnabled ? "space-y-4" : "mt-7 space-y-4"}
                onSubmit={(e) => {
                  e.preventDefault();
                  void requestOtp();
                }}
              >
                {mode === "register" && (
                  <Input
                    label="Nama"
                    type="text"
                    name="name"
                    placeholder="Nama lengkap"
                    leftIcon={<UserIcon className="h-4 w-4" />}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                  />
                )}
                <Input
                  label="Email"
                  type="email"
                  name="email"
                  placeholder="kamu@perusahaan.com"
                  leftIcon={<Mail className="h-4 w-4" />}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                <Button type="submit" size="lg" className="w-full" loading={pending} disabled={googlePending}>
                  Kirim kode ke email
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </>
          ) : (
            <form
              className="mt-7 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void verifyOtp(otp);
              }}
            >
              {info && (
                <p className="rounded-xl border border-border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">{info}</p>
              )}
              <Input
                ref={otpRef}
                label="Kode masuk"
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="123456"
                leftIcon={<KeyRound className="h-4 w-4" />}
                className="text-lg tracking-[0.4em]"
                value={otp}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setOtp(v);
                  if (v.length === 6 && !pending) void verifyOtp(v);
                }}
                required
              />
              {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
              <Button type="submit" size="lg" className="w-full" loading={pending} disabled={otp.length !== 6}>
                {mode === "login" ? "Masuk" : "Daftar"}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError(undefined);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Ganti email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || pending}
                  onClick={() => void requestOtp()}
                  className="cursor-pointer font-semibold text-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-muted-foreground dark:text-brand-400"
                >
                  {cooldown > 0 ? `Kirim ulang (${cooldown})` : "Kirim ulang kode"}
                </button>
              </div>
            </form>
          )}

          {step === "email" && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
              <button
                type="button"
                onClick={() => switchMode(mode === "login" ? "register" : "login")}
                className="cursor-pointer font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
              >
                {mode === "login" ? "Daftar di sini" : "Masuk"}
              </button>
            </p>
          )}

          <div className="mt-6 rounded-xl border border-border bg-muted/50 px-4 py-3 text-center text-xs text-muted-foreground">
            Tanpa password — masuk dengan kode sekali pakai yang dikirim ke email{googleEnabled ? " atau akun Google" : ""}.
          </div>
        </div>
      </div>
    </div>
  );
}
