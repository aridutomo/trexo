import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { pushConfigured, removeSubscription, saveSubscription } from "@/lib/push";

type SubBody = { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; endpoint?: string };

// Hanya layanan push resmi browser: server mengirim POST ke endpoint ini, jadi
// URL bebas dari klien bisa dipakai untuk menembak alamat lain (SSRF).
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

function validEndpoint(e: unknown): e is string {
  if (typeof e !== "string" || e.length > 2048) return false;
  try {
    const u = new URL(e);
    return u.protocol === "https:" && u.port === "" && PUSH_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
}

/** Simpan langganan push browser ini untuk user yang sedang login. */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!pushConfigured()) return Response.json({ error: "Notifikasi push belum diaktifkan di server." }, { status: 503 });

  const body = (await req.json().catch(() => null)) as SubBody | null;
  const s = body?.subscription;
  if (!s || !validEndpoint(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth || s.keys.p256dh.length > 255 || s.keys.auth.length > 255) {
    return Response.json({ error: "Data langganan tidak valid." }, { status: 400 });
  }
  await saveSubscription(
    session.user.id,
    { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } },
    req.headers.get("user-agent"),
  );
  return Response.json({ ok: true });
}

/** Matikan langganan browser ini (user mematikan saklar notifikasi). */
export async function DELETE(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as SubBody | null;
  if (!validEndpoint(body?.endpoint)) return Response.json({ error: "Endpoint tidak valid." }, { status: 400 });
  await removeSubscription(session.user.id, body.endpoint);
  return Response.json({ ok: true });
}
