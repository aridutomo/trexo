/**
 * Dipanggil Next.js sekali saat server start. Menyalakan worker latar belakang
 * (pengingat review) — hanya di runtime Node, bukan saat build / edge.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.REVIEW_REMINDER_DISABLED === "1") return;
  const { startReviewReminderWorker } = await import("@/lib/review-reminder");
  startReviewReminderWorker();
}
