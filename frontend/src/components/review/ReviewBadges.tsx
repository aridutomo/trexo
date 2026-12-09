import { Badge } from "@/components/ui/Badge";
import type { ReviewSummary } from "@/lib/types";

export function reviewStateBadge(r: Pick<ReviewSummary, "status" | "expired" | "total" | "approved" | "revision" | "pending">) {
  if (r.status === "closed") return <Badge tone="slate">Ditutup</Badge>;
  if (r.expired) return <Badge tone="rose">Kedaluwarsa</Badge>;
  if (r.revision > 0) return <Badge tone="amber" dot>Perlu revisi</Badge>;
  if (r.total > 0 && r.approved === r.total) return <Badge tone="emerald" dot>Semua oke</Badge>;
  return <Badge tone="blue" dot>Menunggu reviewer</Badge>;
}
