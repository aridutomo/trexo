"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { api } from "@/lib/api";
import { DECISION_META, type TaskReview } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatRelative } from "@/lib/utils";

/** Status review eksternal untuk satu task (hanya tampil bila task pernah direview). */
export function TaskReviewCard({ taskId }: { taskId: string }) {
  const [reviews, setReviews] = useState<TaskReview[]>([]);

  useEffect(() => {
    api.review.forTask(taskId).then(setReviews).catch(() => setReviews([]));
  }, [taskId]);

  if (reviews.length === 0) return null;

  return (
    <Card className="p-5">
      <h3 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-foreground">
        <ClipboardCheck className="h-4 w-4" /> Review
      </h3>
      <div className="space-y-3">
        {reviews.map((r) => (
          <Link key={r.itemId} href={`/app/reviews/${r.reviewId}`} className="pressable block rounded-2xl bg-muted/60 p-3.5 hover:bg-muted">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-foreground">{r.reviewerName}</span>
              <Badge tone={DECISION_META[r.decision].tone} dot>{DECISION_META[r.decision].label}</Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {r.reviewTitle}
              {r.decidedAt && <> · {formatRelative(r.decidedAt)}</>}
            </p>
            {r.note && <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs text-foreground">“{r.note}”</p>}
          </Link>
        ))}
      </div>
    </Card>
  );
}
