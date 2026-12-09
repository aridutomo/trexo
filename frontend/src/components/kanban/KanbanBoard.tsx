"use client";

import { useMemo } from "react";
import { DragDropContext, Droppable, type DropResult } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { KanbanCard } from "./KanbanCard";
import { useTrexo } from "@/lib/store";
import { STATUS_META, STATUS_ORDER, type Task, type TaskStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  tasks: Task[];
  onAdd: (status: TaskStatus) => void;
}

export function KanbanBoard({ tasks, onAdd }: Props) {
  const moveTask = useTrexo((s) => s.moveTask);
  const comments = useTrexo((s) => s.comments);

  const byStatus = useMemo(() => {
    const acc: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      review: [],
      done: [],
    };
    tasks.forEach((t) => acc[t.status].push(t));
    return acc;
  }, [tasks]);

  const commentCount = (taskId: string) =>
    comments.filter((c) => c.taskId === taskId).length;

  const onDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    const from = source.droppableId as TaskStatus;
    const to = destination.droppableId as TaskStatus;
    if (from === to) return; // urutan dalam kolom tidak disimpan
    // Real-time update status (mensimulasikan PATCH/PUT ke API)
    moveTask(draggableId, to);
  };

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="scrollbar-thin flex snap-x gap-4 overflow-x-auto pb-4">
        {STATUS_ORDER.map((status) => {
          const meta = STATUS_META[status];
          const list = byStatus[status];
          return (
            <Droppable key={status} droppableId={status}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={cn(
                    "flex w-[300px] shrink-0 snap-start flex-col rounded-[24px] transition-colors xl:w-auto xl:min-w-0 xl:flex-1",
                    snapshot.isDraggingOver
                      ? "bg-brand-500/10 ring-2 ring-inset ring-brand-400/60"
                      : "bg-muted/60 dark:bg-muted/40"
                  )}
                >
                  {/* Header kolom */}
                  <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
                    <div className="flex items-center gap-2">
                      <span className={cn("h-2.5 w-2.5 rounded-full", meta.dot)} />
                      <span className="text-sm font-bold text-foreground">{meta.label}</span>
                      <span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground shadow-soft">
                        {list.length}
                      </span>
                    </div>
                    <button
                      onClick={() => onAdd(status)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-brand-600 dark:hover:text-brand-400"
                      title={`Tambah task di ${meta.label}`}
                      aria-label={`Tambah task di ${meta.label}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Cards */}
                  <div className="flex min-h-[10rem] flex-col gap-2.5 px-2.5 pb-3 pt-1">
                    {list.length === 0 && !snapshot.isDraggingOver && (
                      <div className="rounded-2xl border-2 border-dashed border-border py-8 text-center text-xs font-medium text-muted-foreground">
                        Tarik task ke sini
                      </div>
                    )}
                    {list.map((task, index) => (
                      <KanbanCard
                        key={task.id}
                        task={task}
                        index={index}
                        commentCount={commentCount(task.id)}
                      />
                    ))}
                    {provided.placeholder}
                  </div>
                </div>
              )}
            </Droppable>
          );
        })}
      </div>
    </DragDropContext>
  );
}
