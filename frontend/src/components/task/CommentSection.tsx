"use client";

import { useMemo, useState } from "react";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { useTrexo } from "@/lib/store";
import { formatRelative } from "@/lib/utils";
import type { Comment } from "@/lib/types";

export function CommentSection({ taskId }: { taskId: string }) {
  const comments = useTrexo((s) => s.comments);
  const user = useTrexo((s) => s.user);
  const addComment = useTrexo((s) => s.addComment);
  const deleteComment = useTrexo((s) => s.deleteComment);

  const [text, setText] = useState("");

  const taskComments = useMemo(
    () =>
      comments
        .filter((c) => c.taskId === taskId)
        .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)),
    [comments, taskId]
  );

  const submit = async () => {
    if (!text.trim()) return;
    const value = text.trim();
    setText("");
    try {
      await addComment(taskId, value);
    } catch (e) {
      console.error("[trexo] addComment failed:", e);
    }
  };

  const authorOf = (c: Comment) =>
    c.userId === user?.id
      ? { name: user.name, color: user.avatarColor, self: true }
      : { name: "Anggota Tim", color: "#64748b", self: false };

  return (
    <section className="rounded-[28px] bg-card p-5 shadow-card sm:p-6" aria-label="Komentar">
      <h2 className="mb-4 flex items-center gap-2 text-[15px] font-bold text-foreground">
        <MessageSquare className="h-[18px] w-[18px] text-muted-foreground" aria-hidden />
        Komentar
        {taskComments.length > 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground">
            {taskComments.length}
          </span>
        )}
      </h2>

      <div className="space-y-4">
        {taskComments.length === 0 && (
          <p className="rounded-2xl bg-muted/60 px-4 py-5 text-center text-sm text-muted-foreground">
            Belum ada komentar. Catat progres atau keputusan penting di sini.
          </p>
        )}
        {taskComments.map((c) => {
          const author = authorOf(c);
          return (
            <div key={c.id} className="group flex gap-3">
              <Avatar name={author.name} color={author.color} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{author.name}</span>
                  <span className="text-xs text-muted-foreground">{formatRelative(c.createdAt)}</span>
                  {author.self && (
                    <button
                      onClick={() => deleteComment(c.id)}
                      className="-my-1 ml-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground/70 transition-all hover:bg-rose-50 hover:text-rose-500 focus:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 dark:hover:bg-rose-500/10"
                      aria-label="Hapus komentar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-1 whitespace-pre-wrap break-words rounded-2xl rounded-tl-md bg-muted px-3.5 py-2.5 text-[15px] leading-relaxed text-foreground">
                  {c.content}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Composer */}
      <div className="mt-5 flex items-end gap-2 rounded-3xl bg-muted/70 p-1.5 pl-4 focus-within:ring-2 focus-within:ring-brand-500">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          aria-label="Tulis komentar"
          placeholder="Tulis komentar…"
          className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-[15px] [field-sizing:content]"
        />
        <button
          onClick={submit}
          disabled={!text.trim()}
          aria-label="Kirim komentar"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white transition-all active:scale-90 disabled:cursor-not-allowed disabled:bg-muted-foreground/25 dark:bg-brand-500"
        >
          <Send className="h-[18px] w-[18px]" />
        </button>
      </div>
      <p className="mt-1.5 hidden px-4 text-[11px] text-muted-foreground lg:block">Ctrl + Enter untuk kirim</p>
    </section>
  );
}
