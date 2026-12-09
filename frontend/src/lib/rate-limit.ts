/**
 * Rate limiter sederhana di memori (cukup untuk satu container frontend).
 * Dipakai server action login, karena panggilan auth.api.* dari server TIDAK
 * melewati rateLimit bawaan better-auth (yang hanya berlaku untuk request HTTP).
 */
const hits = new Map<string, number[]>();

/** true = boleh; false = melebihi `max` dalam `windowMs` terakhir. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) {
    for (const [k, v] of hits) if (v.every((t) => now - t > 3_600_000)) hits.delete(k);
  }
  return true;
}
