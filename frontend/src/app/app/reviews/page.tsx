"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, ChevronRight } from "lucide-react";
import { api } from "@/lib/api";
import type { ReviewSummary } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatRelative } from "@/lib/utils";
import { reviewStateBadge } from "@/components/review/ReviewBadges";

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<ReviewSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.review.list().then(setReviews).catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat"));
  }, []);

  return (
    <div className="px-4 pt-4 lg:px-8 lg:pt-8">
      <div className="mx-auto max-w-4xl">
        <p className="mb-5 px-1 text-sm leading-relaxed text-muted-foreground">
          Link review yang kamu bagikan ke orang lain. Buat link baru dari halaman project → <b className="text-foreground">Minta review</b>.
        </p>

        {error && <p className="text-sm text-rose-600">{error}</p>}
        {reviews === null && !error && (
          <div className="space-y-3" aria-busy="true" aria-label="Memuat">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-28 rounded-3xl" />)}
          </div>
        )}
        {reviews?.length === 0 && (
          <EmptyState
            icon={<ClipboardCheck className="h-6 w-6" />}
            title="Belum ada review"
            description="Buka salah satu project, klik Minta Review, pilih task-nya, lalu bagikan link-nya ke reviewer."
          />
        )}
        <div className="space-y-3">
          {reviews?.map((r) => (
            <Link key={r.id} href={`/app/reviews/${r.id}`} className="pressable block rounded-3xl">
              <Card className="flex items-center gap-4 p-5 transition-shadow hover:shadow-lift">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-base font-bold text-foreground">{r.title}</span>
                    {reviewStateBadge(r)}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.projectName} · reviewer <b>{r.reviewerName}</b> · dibuat {formatRelative(r.createdAt)}
                    {r.lastSubmittedAt && <> · diisi {formatRelative(r.lastSubmittedAt)}</>}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    <Badge tone="emerald">{r.approved} oke</Badge>
                    <Badge tone="amber">{r.revision} revisi</Badge>
                    <Badge tone="slate">{r.pending} menunggu</Badge>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
