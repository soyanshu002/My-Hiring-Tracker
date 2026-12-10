"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, GripVertical } from "lucide-react";
import {
  normalizeSelectedProjectIds,
  orderProjectsWithSelectedFirst,
  reorderSelectedProjectIds,
} from "@/lib/projects/order";
import type { Project, ProjectRanking } from "@/types/models";

interface ReorderableProjectsListProps {
  projects: Project[];
  selectedIds: string[];
  rankings?: ProjectRanking[];
  onToggleProject: (projectId: string) => void | Promise<void>;
  onChangeOrder: (nextSelectedIds: string[]) => void | Promise<void>;
  compact?: boolean;
}

export function ReorderableProjectsList({
  projects,
  selectedIds,
  rankings,
  onToggleProject,
  onChangeOrder,
  compact = false,
}: ReorderableProjectsListProps) {
  const cleanSelectedIds = useMemo(
    () => normalizeSelectedProjectIds(projects, selectedIds),
    [projects, selectedIds]
  );

  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragOrderRef = useRef<string[] | null>(null);
  const selectedListRef = useRef<HTMLDivElement | null>(null);

  const activeOrder = dragOrder ?? cleanSelectedIds;

  const { selected, unselected } = useMemo(
    () => orderProjectsWithSelectedFirst(projects, activeOrder, rankings),
    [projects, activeOrder, rankings]
  );

  const rankById = useMemo(
    () => new Map((rankings ?? []).map((r) => [r.projectId, r])),
    [rankings]
  );

  function handleMoveStep(projectId: string, direction: "up" | "down") {
    const next = reorderSelectedProjectIds(
      cleanSelectedIds,
      projectId,
      direction
    );
    if (next !== cleanSelectedIds) {
      void onChangeOrder(next);
    }
  }

  function handleGripPointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    projectId: string
  ) {
    if (cleanSelectedIds.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    const initial = [...cleanSelectedIds];
    dragOrderRef.current = initial;
    setDragOrder(initial);
    setDraggingId(projectId);
  }

  function handleGripPointerMove(
    e: React.PointerEvent<HTMLDivElement>,
    projectId: string
  ) {
    if (draggingId !== projectId || !dragOrderRef.current || !selectedListRef.current) {
      return;
    }

    const rowEls = Array.from(
      selectedListRef.current.querySelectorAll<HTMLElement>(
        "[data-reorder-selected-id]"
      )
    );
    if (rowEls.length < 2) return;

    let targetIndex = dragOrderRef.current.length - 1;
    for (let i = 0; i < rowEls.length; i++) {
      const rect = rowEls[i].getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      if (e.clientY < midpoint) {
        targetIndex = i;
        break;
      }
    }

    const current = dragOrderRef.current;
    const next = reorderSelectedProjectIds(current, projectId, targetIndex);
    if (next !== current) {
      dragOrderRef.current = next;
      setDragOrder(next);
    }
  }

  function finishDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    const finalOrder = dragOrderRef.current;
    dragOrderRef.current = null;
    setDragOrder(null);
    setDraggingId(null);

    if (
      finalOrder &&
      finalOrder.join("|") !== cleanSelectedIds.join("|")
    ) {
      void onChangeOrder(finalOrder);
    }
  }

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div ref={selectedListRef} className="space-y-2">
          {selected.length > 1 && (
            <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Hold grip handle (≡) and drag up/down, or tap ↑ ↓ to reorder
              selected projects.
            </p>
          )}
          {selected.map((project, idx) => {
            const rank = rankById.get(project.id);
            const isDragging = draggingId === project.id;

            return (
              <div
                key={project.id}
                data-reorder-selected-id={project.id}
                className={`flex items-center justify-between gap-2 rounded-xl border transition ${
                  compact ? "p-2.5" : "p-3"
                } ${
                  isDragging
                    ? "z-10 scale-[1.01] border-brand-500 bg-brand-600/20 shadow-md"
                    : "border-brand-500/60 bg-brand-600/10"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {selected.length > 1 && (
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`Hold and drag ${project.title} to reorder`}
                      style={{ touchAction: "none" }}
                      onPointerDown={(e) =>
                        handleGripPointerDown(e, project.id)
                      }
                      onPointerMove={(e) =>
                        handleGripPointerMove(e, project.id)
                      }
                      onPointerUp={finishDrag}
                      onPointerCancel={finishDrag}
                      className={`flex min-h-[40px] min-w-[32px] shrink-0 cursor-grab items-center justify-center rounded-lg border border-transparent text-brand-500 active:cursor-grabbing dark:text-brand-300 ${
                        isDragging
                          ? "bg-brand-600/25"
                          : "hover:bg-brand-600/10"
                      }`}
                    >
                      <GripVertical className="h-4 w-4" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void onToggleProject(project.id)}
                    className="flex min-w-0 flex-1 items-start gap-2 text-left"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-500 dark:text-brand-400" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-brand-600/20 px-1.5 py-0.5 text-[10px] font-bold text-brand-600 dark:text-brand-300">
                          #{idx + 1}
                        </span>
                        <span
                          className={`${
                            compact ? "text-xs" : "text-sm"
                          } font-bold`}
                        >
                          {project.title}
                        </span>
                        {rank && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            {rank.score}% fit
                          </span>
                        )}
                      </div>
                      {!compact && rank?.reason && (
                        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                          {rank.reason}
                        </p>
                      )}
                    </div>
                  </button>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveStep(project.id, "up")}
                    aria-label={`Move ${project.title} up`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === selected.length - 1}
                    onClick={() => handleMoveStep(project.id, "down")}
                    aria-label={`Move ${project.title} down`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {unselected.length > 0 && (
        <div className="space-y-2 pt-1">
          {unselected.map((project) => {
            const rank = rankById.get(project.id);
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => void onToggleProject(project.id)}
                className={`flex w-full items-start gap-2.5 rounded-xl border border-neutral-200 text-left transition hover:border-brand-500/50 dark:border-neutral-800 ${
                  compact ? "p-2.5" : "p-3"
                }`}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400 dark:text-neutral-600" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`${
                        compact ? "text-xs" : "text-sm"
                      } font-semibold text-neutral-700 dark:text-neutral-300`}
                    >
                      {project.title}
                    </span>
                    {rank && (
                      <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[11px] font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                        {rank.score}% fit
                      </span>
                    )}
                  </div>
                  {!compact && rank?.reason && (
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {rank.reason}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
