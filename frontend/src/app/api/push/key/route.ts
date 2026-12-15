import { VAPID_PUBLIC_KEY, pushConfigured } from "@/lib/push";

/** Kunci publik VAPID untuk pushManager.subscribe() di browser (aman dibagikan). */
export async function GET() {
  return Response.json({ enabled: pushConfigured(), publicKey: VAPID_PUBLIC_KEY || null });
}
