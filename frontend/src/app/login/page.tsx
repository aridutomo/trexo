import { googleEnabled } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

// Status Google dibaca dari env saat runtime (GOOGLE_CLIENT_ID/SECRET), jadi halaman
// ini tidak boleh di-prerender saat build.
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  google: "Login Google gagal atau dibatalkan. Coba lagi.",
  FORBIDDEN: "Akun Anda dinonaktifkan.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const initialError = error ? (ERRORS[error] ?? "Login gagal. Coba lagi.") : undefined;
  return <LoginForm googleEnabled={googleEnabled} initialError={initialError} />;
}
