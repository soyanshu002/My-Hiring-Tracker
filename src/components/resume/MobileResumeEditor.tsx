"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { OnePageTrimAdvisor } from "@/components/resume/OnePageTrimAdvisor";
import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import {
  BULLET_EMPHASIS_OPTIONS,
  applyBulletEmphasisFromBank,
  resolveProjectBankBullets,
} from "@/lib/resume/generator";
import {
  getDefaultSectionOrder,
  isSectionNonEmpty,
  reorderSectionOrder,
  resolveSectionOrder,
} from "@/lib/resume/sections";
import type {
  BulletEmphasis,
  JdAnalysis,
  Profile,
  Project,
  ResumeSectionKey,
  TailoredResumeContent,
} from "@/types/models";

interface MobileResumeEditorProps {
  content: TailoredResumeContent;
  profile: Profile;
  availableProjects: Project[];
  analysis?: JdAnalysis | null;
  jdText?: string;
  bulletStyle?: BulletEmphasis;
  onChangeBulletStyle?: (nextStyle: BulletEmphasis) => void | Promise<void>;
  onRetailorBullets?: (style: BulletEmphasis) => void | Promise<void>;
  retailoring?: boolean;
  canUndo?: boolean;
  undoCount?: number;
  lastUndoLabel?: string;
  onUndo?: () => void;
  onSave?: () => void | Promise<void>;
  saving?: boolean;
  savedNotice?: string | null;
  onChange: (next: TailoredResumeContent, historyLabel?: string) => void;
  onSyncSectionToggles?: (toggles: {
    includeEducation?: boolean;
    includeExperience: boolean;
    includeLeadership: boolean;
    includeAchievements: boolean;
    activeProjectIds: string[];
  }) => void;
}

interface EditorSectionProps {
  id: string;
  title: string;
  countLabel: string;
  open: boolean;
  onToggle: () => void;
  onDeleteSection?: () => void;
  reorderKey?: ResumeSectionKey;
  orderIndex?: number;
  totalReorderable?: number;
  isDragging?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onGripPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onGripPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onGripPointerEnd?: (e: React.PointerEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
}

function EditorSection({
  title,
  countLabel,
  open,
  onToggle,
  onDeleteSection,
  reorderKey,
  orderIndex,
  totalReorderable = 0,
  isDragging = false,
  onMoveUp,
  onMoveDown,
  onGripPointerDown,
  onGripPointerMove,
  onGripPointerEnd,
  children,
}: EditorSectionProps) {
  const canReorder = Boolean(reorderKey) && totalReorderable > 1;

  return (
    <div
      data-reorder-section-id={reorderKey}
      className={`overflow-hidden rounded-2xl border transition ${
        isDragging
          ? "z-10 scale-[1.01] border-brand-500 bg-brand-600/10 shadow-md dark:bg-brand-950/30"
          : "border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
      }`}
    >
      <div className="flex items-center justify-between gap-1.5 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {canReorder && onGripPointerDown && onGripPointerMove && onGripPointerEnd && (
            <div
              role="button"
              tabIndex={0}
              aria-label={`Hold and drag ${title} section to reorder`}
              style={{ touchAction: "none" }}
              onPointerDown={onGripPointerDown}
              onPointerMove={onGripPointerMove}
              onPointerUp={onGripPointerEnd}
              onPointerCancel={onGripPointerEnd}
              className={`flex min-h-[40px] min-w-[30px] shrink-0 cursor-grab items-center justify-center rounded-lg border border-transparent text-brand-500 active:cursor-grabbing dark:text-brand-300 ${
                isDragging ? "bg-brand-600/20" : "hover:bg-brand-600/10"
              }`}
            >
              <GripVertical className="h-4 w-4" />
            </div>
          )}

          <button
            type="button"
            onClick={onToggle}
            className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2 text-left"
          >
            {open ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-neutral-400" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {typeof orderIndex === "number" && canReorder && (
                  <span className="shrink-0 rounded bg-brand-600/15 px-1.5 py-0.5 text-[10px] font-bold text-brand-600 dark:text-brand-300">
                    #{orderIndex + 1}
                  </span>
                )}
                <h3 className="truncate text-sm font-bold">{title}</h3>
              </div>
              <p className="text-[11px] text-neutral-400">{countLabel}</p>
            </div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {canReorder && (
            <>
              <button
                type="button"
                disabled={orderIndex === 0}
                onClick={onMoveUp}
                aria-label={`Move ${title} section up`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={orderIndex === totalReorderable - 1}
                onClick={onMoveDown}
                aria-label={`Move ${title} section down`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {onDeleteSection && (
            <button
              type="button"
              onClick={onDeleteSection}
              aria-label={`Delete ${title} section`}
              title={`Delete ${title} section`}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-rose-500/30 px-2 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10 dark:text-rose-400 sm:px-2.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete Section</span>
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="space-y-3 border-t border-neutral-200 p-4 dark:border-neutral-800">
          {children}
        </div>
      )}
    </div>
  );
}

function mergeVisibleSectionOrder(
  fullOrder: ResumeSectionKey[],
  nextVisibleOrder: ResumeSectionKey[]
): ResumeSectionKey[] {
  const visibleSet = new Set<ResumeSectionKey>(nextVisibleOrder);
  let cursor = 0;
  return fullOrder.map((k) => {
    if (!visibleSet.has(k)) return k;
    const replacement = nextVisibleOrder[cursor];
    cursor += 1;
    return replacement;
  });
}

export function MobileResumeEditor({
  content,
  profile,
  availableProjects,
  analysis,
  jdText = "",
  bulletStyle,
  onChangeBulletStyle,
  onRetailorBullets,
  retailoring = false,
  canUndo,
  undoCount,
  lastUndoLabel,
  onUndo,
  onSave,
  saving = false,
  savedNotice,
  onChange,
  onSyncSectionToggles,
}: MobileResumeEditorProps) {
  const activeBulletStyle: BulletEmphasis =
    content.bulletStyle ?? bulletStyle ?? "auto";
  const activeBulletMeta =
    BULLET_EMPHASIS_OPTIONS.find((o) => o.value === activeBulletStyle) ??
    BULLET_EMPHASIS_OPTIONS[0];
  const [openKey, setOpenKey] = useState<string>("projects");
  const [skillInput, setSkillInput] = useState<Record<string, string>>({});
  const [courseworkInput, setCourseworkInput] = useState("");
  const [localHistory, setLocalHistory] = useState<
    Array<{ content: TailoredResumeContent; label: string }>
  >([]);
  const [dragVisibleOrder, setDragVisibleOrder] = useState<
    ResumeSectionKey[] | null
  >(null);
  const [draggingSection, setDraggingSection] =
    useState<ResumeSectionKey | null>(null);
  const dragOrderRef = useRef<ResumeSectionKey[] | null>(null);
  const sectionsListRef = useRef<HTMLDivElement | null>(null);

  const fitInfo = useMemo(() => fitResumeToOnePage(content), [content]);

  function emit(next: TailoredResumeContent, historyLabel?: string) {
    if (!onUndo && historyLabel) {
      setLocalHistory((prev) => [
        ...prev.slice(-29),
        { content: structuredClone(content), label: historyLabel },
      ]);
    }
    onChange(next, historyLabel);
    if (onSyncSectionToggles) {
      onSyncSectionToggles({
        includeEducation: next.education.length > 0,
        includeExperience: next.experience.length > 0,
        includeLeadership: next.leadership.length > 0,
        includeAchievements:
          next.achievements.length > 0 || next.certifications.length > 0,
        activeProjectIds: next.projects.map((p) => p.projectId),
      });
    }
  }

  const effectiveCanUndo = onUndo ? Boolean(canUndo) : localHistory.length > 0;
  const effectiveUndoCount = onUndo ? (undoCount ?? 0) : localHistory.length;
  const effectiveUndoLabel = onUndo
    ? lastUndoLabel
    : localHistory[localHistory.length - 1]?.label;

  function handleUndoClick() {
    if (onUndo) {
      onUndo();
      return;
    }
    if (localHistory.length === 0) return;
    const prev = localHistory[localHistory.length - 1];
    setLocalHistory((h) => h.slice(0, -1));
    onChange(prev.content);
  }

  function toggle(key: string) {
    setOpenKey((prev) => (prev === key ? "" : key));
  }

  const isT2 = content.templateId === "template_2";

  const fullSectionOrder = useMemo(
    () => resolveSectionOrder(content),
    [content]
  );

  const visibleSectionOrder = useMemo(
    () => fullSectionOrder.filter((key) => isSectionNonEmpty(content, key)),
    [fullSectionOrder, content]
  );

  const activeVisibleOrder = dragVisibleOrder ?? visibleSectionOrder;

  const isCustomOrder = useMemo(() => {
    const defaults = getDefaultSectionOrder(content.templateId);
    return fullSectionOrder.join("|") !== defaults.join("|");
  }, [content.templateId, fullSectionOrder]);

  function applyVisibleSectionOrder(nextVisible: ResumeSectionKey[]) {
    const next = structuredClone(content);
    next.sectionOrder = mergeVisibleSectionOrder(fullSectionOrder, nextVisible);
    emit(next, "Reorder sections");
  }

  function handleMoveSection(
    key: ResumeSectionKey,
    direction: "up" | "down"
  ) {
    const nextVisible = reorderSectionOrder(
      visibleSectionOrder,
      key,
      direction
    );
    if (nextVisible !== visibleSectionOrder) {
      applyVisibleSectionOrder(nextVisible);
    }
  }

  function handleGripPointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    key: ResumeSectionKey
  ) {
    if (visibleSectionOrder.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    const initial = [...visibleSectionOrder];
    dragOrderRef.current = initial;
    setDragVisibleOrder(initial);
    setDraggingSection(key);
  }

  function handleGripPointerMove(
    e: React.PointerEvent<HTMLDivElement>,
    key: ResumeSectionKey
  ) {
    if (
      draggingSection !== key ||
      !dragOrderRef.current ||
      !sectionsListRef.current
    ) {
      return;
    }

    const rowEls = Array.from(
      sectionsListRef.current.querySelectorAll<HTMLElement>(
        "[data-reorder-section-id]"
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
    const next = reorderSectionOrder(current, key, targetIndex);
    if (next !== current) {
      dragOrderRef.current = next;
      setDragVisibleOrder(next);
    }
  }

  function finishSectionDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingSection) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    const finalOrder = dragOrderRef.current;
    dragOrderRef.current = null;
    setDragVisibleOrder(null);
    setDraggingSection(null);

    if (
      finalOrder &&
      finalOrder.join("|") !== visibleSectionOrder.join("|")
    ) {
      applyVisibleSectionOrder(finalOrder);
    }
  }

  function handleResetSectionOrder() {
    const next = structuredClone(content);
    next.sectionOrder = getDefaultSectionOrder(content.templateId);
    emit(next, "Reset section order");
  }

  const unusedBankProjects = availableProjects.filter(
    (bp) => !content.projects.some((p) => p.projectId === bp.id)
  );

  const hasSkillsSection = isT2
    ? content.skills.length > 0
    : content.skills.length > 0 || content.relevantCoursework.length > 0;

  return (
    <div className="space-y-3">
      {/* Top Edit Bar: 1-Page Status + Undo / Revive Deleted Changes */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center gap-2 text-xs">
          {fitInfo.fits ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : (
            <AlertCircle className="h-4 w-4 text-amber-500" />
          )}
          <span className="font-semibold">
            {fitInfo.fits
              ? `Fits 1 Page (${fitInfo.fillPercent}% full)`
              : `Over 1 Page (${fitInfo.fillPercent}% · +${fitInfo.overflowPt} pt)`}
          </span>
        </div>

        <button
          type="button"
          disabled={!effectiveCanUndo}
          onClick={handleUndoClick}
          title={
            effectiveUndoLabel
              ? `Undo: ${effectiveUndoLabel}`
              : "Undo last change"
          }
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-600/10 px-3 text-xs font-semibold text-brand-600 transition hover:bg-brand-600/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-brand-300"
        >
          <Undo2 className="h-3.5 w-3.5" />
          <span>
            Undo{effectiveUndoCount > 0 ? ` (${effectiveUndoCount})` : ""}
          </span>
          {effectiveUndoLabel && (
            <span className="hidden max-w-[160px] truncate text-[10px] font-normal opacity-80 sm:inline">
              · {effectiveUndoLabel}
            </span>
          )}
        </button>
      </div>

      {/* Section-Wise 1-Page Trim Suggestions when content overflows */}
      {!fitInfo.fits && (
        <OnePageTrimAdvisor
          content={content}
          analysis={analysis}
          jdText={jdText}
          defaultExpanded
          onApplyDrop={(next, label) => emit(next, label)}
          onSwitchToShort={() => {
            if (onChangeBulletStyle) {
              void onChangeBulletStyle("short");
            } else {
              emit(
                applyBulletEmphasisFromBank(content, availableProjects, "short"),
                "Switch to Short bullets"
              );
            }
          }}
        />
      )}

      {/* Header */}
      <EditorSection
        id="header"
        title="Header & Contact"
        countLabel={content.header.name}
        open={openKey === "header"}
        onToggle={() => toggle("header")}
      >
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={content.header.name}
            onChange={(e) => {
              const next = structuredClone(content);
              next.header.name = e.target.value;
              emit(next);
            }}
            placeholder="Full Name"
            className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-3 text-sm font-bold dark:border-neutral-700"
          />
          <input
            type="email"
            value={content.header.email}
            onChange={(e) => {
              const next = structuredClone(content);
              next.header.email = e.target.value;
              emit(next);
            }}
            placeholder="Email"
            className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
          />
          <input
            type="text"
            value={content.header.phone}
            onChange={(e) => {
              const next = structuredClone(content);
              next.header.phone = e.target.value;
              emit(next);
            }}
            placeholder="Phone"
            className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
          />
          <input
            type="text"
            value={content.header.linkedin}
            onChange={(e) => {
              const next = structuredClone(content);
              next.header.linkedin = e.target.value;
              emit(next);
            }}
            placeholder="LinkedIn URL"
            className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
          />
          <input
            type="text"
            value={content.header.github}
            onChange={(e) => {
              const next = structuredClone(content);
              next.header.github = e.target.value;
              emit(next);
            }}
            placeholder="GitHub URL"
            className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
          />
          <input
            type="text"
            value={content.header.portfolio ?? ""}
            onChange={(e) => {
              const next = structuredClone(content);
              next.header.portfolio = e.target.value;
              emit(next);
            }}
            placeholder="Portfolio URL"
            className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
          />
        </div>
      </EditorSection>

      {/* Reorderable Resume Sections */}
      {activeVisibleOrder.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Hold grip handle (≡) and drag up/down, or tap ↑ ↓ to reorder resume
            sections.
          </p>
          {isCustomOrder && (
            <button
              type="button"
              onClick={handleResetSectionOrder}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-500 hover:underline dark:text-brand-300"
            >
              <RotateCcw className="h-3 w-3" /> Reset order
            </button>
          )}
        </div>
      )}

      <div ref={sectionsListRef} className="space-y-3">
        {activeVisibleOrder.map((sectionKey, orderIdx) => {
          const reorderProps = {
            reorderKey: sectionKey,
            orderIndex: orderIdx,
            totalReorderable: activeVisibleOrder.length,
            isDragging: draggingSection === sectionKey,
            onMoveUp: () => handleMoveSection(sectionKey, "up"),
            onMoveDown: () => handleMoveSection(sectionKey, "down"),
            onGripPointerDown: (e: React.PointerEvent<HTMLDivElement>) =>
              handleGripPointerDown(e, sectionKey),
            onGripPointerMove: (e: React.PointerEvent<HTMLDivElement>) =>
              handleGripPointerMove(e, sectionKey),
            onGripPointerEnd: finishSectionDrag,
          };

          if (sectionKey === "education" && content.education.length > 0) {
            return (
              <EditorSection
                key="education"
                id="education"
                title="Education"
                countLabel={`${content.education.length} entr${content.education.length === 1 ? "y" : "ies"}`}
                open={openKey === "education"}
                onToggle={() => toggle("education")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.education = [];
                  emit(next, "Delete Education section");
                }}
                {...reorderProps}
              >
          {content.education.map((edu, idx) => (
            <div
              key={edu.id}
              className="space-y-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-neutral-400">
                  Education #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.education.splice(idx, 1);
                    emit(next, "Delete education item");
                  }}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={edu.institution}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.education[idx].institution = e.target.value;
                  emit(next);
                }}
                placeholder="Institution"
                className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
              />
              <input
                type="text"
                value={edu.degree}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.education[idx].degree = e.target.value;
                  emit(next);
                }}
                placeholder="Degree"
                className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={edu.gradeLabel}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.education[idx].gradeLabel = e.target.value;
                    emit(next);
                  }}
                  placeholder="CGPA"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={edu.gradeValue}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.education[idx].gradeValue = e.target.value;
                    emit(next);
                  }}
                  placeholder="7.73/10.0"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={edu.dateRange}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.education[idx].dateRange = e.target.value;
                    emit(next);
                  }}
                  placeholder="Nov 2022 - Present"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2 text-xs dark:border-neutral-700"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const next = structuredClone(content);
              next.education.push({
                id: `edu-${Date.now()}`,
                institution: "",
                degree: "",
                gradeLabel: "CGPA",
                gradeValue: "",
                dateRange: "",
              });
              emit(next);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-700 px-3 text-xs font-semibold text-brand-400"
          >
            <Plus className="h-3.5 w-3.5" /> Add Education
          </button>
        </EditorSection>
            );
          }

          if (
            sectionKey === "coursework" &&
            isT2 &&
            content.relevantCoursework.length > 0
          ) {
            return (
              <EditorSection
                key="coursework"
                id="coursework"
                title="Relevant Coursework"
                countLabel={`${content.relevantCoursework.length} course(s)`}
                open={openKey === "coursework"}
                onToggle={() => toggle("coursework")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.relevantCoursework = [];
                  emit(next, "Delete Coursework section");
                }}
                {...reorderProps}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {content.relevantCoursework.map((course) => (
                      <span
                        key={course}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-300"
                      >
                        {course}
                        <button
                          type="button"
                          onClick={() => {
                            const next = structuredClone(content);
                            next.relevantCoursework =
                              next.relevantCoursework.filter(
                                (c) => c !== course
                              );
                            emit(next);
                          }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={courseworkInput}
                      onChange={(e) => setCourseworkInput(e.target.value)}
                      placeholder="Add coursework..."
                      className="min-h-[38px] flex-1 rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const raw = courseworkInput.trim();
                        if (!raw) return;
                        const next = structuredClone(content);
                        next.relevantCoursework = Array.from(
                          new Set([...next.relevantCoursework, raw])
                        );
                        emit(next);
                        setCourseworkInput("");
                      }}
                      className="min-h-[38px] rounded-lg bg-neutral-800 px-3 text-xs font-semibold text-white"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </EditorSection>
            );
          }

          if (sectionKey === "experience" && content.experience.length > 0) {
            return (
              <EditorSection
                key="experience"
                id="experience"
                title={isT2 ? "Work Experience" : "Professional Experience"}
                countLabel={`${content.experience.length} role(s)`}
                open={openKey === "experience"}
                onToggle={() => toggle("experience")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.experience = [];
                  emit(next, "Delete Experience section");
                }}
                {...reorderProps}
              >
          {content.experience.map((exp, eIdx) => (
            <div
              key={exp.id}
              className="space-y-3 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300">
                  Experience #{eIdx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.experience.splice(eIdx, 1);
                    emit(next, "Delete experience role");
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove Role
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Organization
                  </label>
                  <input
                    type="text"
                    value={exp.organization}
                    onChange={(e) => {
                      const next = structuredClone(content);
                      next.experience[eIdx].organization = e.target.value;
                      emit(next);
                    }}
                    placeholder="Organization"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Location
                  </label>
                  <input
                    type="text"
                    value={exp.location}
                    onChange={(e) => {
                      const next = structuredClone(content);
                      next.experience[eIdx].location = e.target.value;
                      emit(next);
                    }}
                    placeholder="Location"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Role Title
                  </label>
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => {
                      const next = structuredClone(content);
                      next.experience[eIdx].role = e.target.value;
                      emit(next);
                    }}
                    placeholder="Role title"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Role Timeline (Date Range)
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={exp.dateRange}
                      onChange={(e) => {
                        const next = structuredClone(content);
                        next.experience[eIdx].dateRange = e.target.value;
                        emit(next);
                      }}
                      placeholder="e.g., May 2025 - Jul 2025"
                      className="min-h-[40px] flex-1 rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                    />
                    {exp.dateRange && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = structuredClone(content);
                          next.experience[eIdx].dateRange = "";
                          emit(next, "Clear experience timeline");
                        }}
                        aria-label="Clear role timeline"
                        title="Clear role timeline"
                        className="flex h-[40px] w-[36px] shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-rose-500 hover:bg-rose-500/10 dark:border-neutral-700 dark:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Sub-projects / Bullet Groups inside experience */}
              <div className="space-y-2.5 border-t border-neutral-200 pt-2.5 dark:border-neutral-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                      Work Details / Sub-Projects ({exp.subProjects.length})
                    </span>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                      Leave Sub-Project Title &amp; Timeline blank to show bullets directly under the Role.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = structuredClone(content);
                      next.experience[eIdx].subProjects.push({
                        id: `sub-${Date.now()}`,
                        title: "",
                        techStack: "",
                        dateRange: "",
                        bullets: [""],
                      });
                      emit(next);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-brand-500 dark:text-brand-400"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Sub-Project
                  </button>
                </div>

                {exp.subProjects.map((sub, sIdx) => (
                  <div
                    key={sub.id}
                    className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-black"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sub.title}
                        onChange={(e) => {
                          const next = structuredClone(content);
                          next.experience[eIdx].subProjects[sIdx].title =
                            e.target.value;
                          emit(next);
                        }}
                        placeholder="Sub-project title (optional)"
                        className="min-h-[38px] flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-bold dark:border-neutral-700 dark:bg-neutral-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = structuredClone(content);
                          next.experience[eIdx].subProjects.splice(sIdx, 1);
                          emit(next, "Delete sub-project");
                        }}
                        aria-label="Delete sub-project"
                        title="Delete sub-project"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                          Tech Stack (optional)
                        </label>
                        <input
                          type="text"
                          value={sub.techStack}
                          onChange={(e) => {
                            const next = structuredClone(content);
                            next.experience[eIdx].subProjects[sIdx].techStack =
                              e.target.value;
                            emit(next);
                          }}
                          placeholder="Tech stack"
                          className="min-h-[36px] w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-xs dark:border-neutral-700 dark:bg-neutral-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                          Sub-Project Timeline (optional)
                        </label>
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={sub.dateRange}
                            onChange={(e) => {
                              const next = structuredClone(content);
                              next.experience[eIdx].subProjects[sIdx].dateRange =
                                e.target.value;
                              emit(next);
                            }}
                            placeholder="Optional sub-project timeline"
                            className="min-h-[36px] flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs dark:border-neutral-700 dark:bg-neutral-950"
                          />
                          {sub.dateRange && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = structuredClone(content);
                                next.experience[eIdx].subProjects[
                                  sIdx
                                ].dateRange = "";
                                emit(next, "Clear sub-project timeline");
                              }}
                              aria-label="Clear sub-project timeline"
                              title="Clear sub-project timeline"
                              className="flex h-[36px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-rose-500 hover:bg-rose-500/10 dark:border-neutral-700 dark:text-rose-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {sub.bullets.map((b, bIdx) => (
                        <div key={bIdx} className="flex gap-1.5">
                          <textarea
                            rows={2}
                            value={b}
                            onChange={(e) => {
                              const next = structuredClone(content);
                              next.experience[eIdx].subProjects[sIdx].bullets[
                                bIdx
                              ] = e.target.value;
                              emit(next);
                            }}
                            className="flex-1 rounded-lg border border-neutral-300 bg-white p-2 text-xs dark:border-neutral-700 dark:bg-neutral-950"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = structuredClone(content);
                              next.experience[eIdx].subProjects[
                                sIdx
                              ].bullets.splice(bIdx, 1);
                              emit(next, "Delete experience bullet");
                            }}
                            aria-label="Delete bullet"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 dark:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const next = structuredClone(content);
                          next.experience[eIdx].subProjects[sIdx].bullets.push(
                            ""
                          );
                          emit(next);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-500 dark:text-brand-400"
                      >
                        <Plus className="h-3 w-3" /> Add Bullet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const next = structuredClone(content);
              next.experience.push({
                id: `exp-${Date.now()}`,
                organization: "",
                location: "",
                role: "",
                dateRange: "",
                subProjects: [
                  {
                    id: `sub-${Date.now()}`,
                    title: "",
                    techStack: "",
                    dateRange: "",
                    bullets: [""],
                  },
                ],
              });
              emit(next);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 text-xs font-semibold text-brand-500 dark:border-neutral-700 dark:text-brand-400"
          >
            <Plus className="h-3.5 w-3.5" /> Add Experience Role
          </button>
        </EditorSection>
            );
          }

          if (sectionKey === "projects" && content.projects.length > 0) {
            return (
              <EditorSection
                key="projects"
                id="projects"
                title="Projects"
                countLabel={`${content.projects.length} project(s)`}
                open={openKey === "projects"}
                onToggle={() => toggle("projects")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.projects = [];
                  emit(next, "Delete Projects section");
                }}
                {...reorderProps}
              >
                {/* Bullet Emphasis & Length Selector */}
                <div className="space-y-2 rounded-xl border border-brand-500/30 bg-brand-600/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold">
                        Bullet Emphasis &amp; Length
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {activeBulletMeta.hint}
                      </p>
                    </div>
                    {onRetailorBullets && (
                      <button
                        type="button"
                        disabled={retailoring}
                        onClick={() => void onRetailorBullets(activeBulletStyle)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-[11px] font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
                      >
                        {retailoring ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Re-tailoring...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5" />
                            Re-tailor AI
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {BULLET_EMPHASIS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          if (onChangeBulletStyle) {
                            void onChangeBulletStyle(opt.value);
                          } else {
                            emit(
                              applyBulletEmphasisFromBank(
                                content,
                                availableProjects,
                                opt.value
                              )
                            );
                          }
                        }}
                        className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold transition ${
                          activeBulletStyle === opt.value
                            ? "bg-brand-600 text-white"
                            : "border border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {content.projects.map((proj, pIdx) => {
                  const bankProject = availableProjects.find(
                    (bp) => bp.id === proj.projectId
                  );
                  return (
                  <div
                    key={`${proj.projectId}-${pIdx}`}
                    className="space-y-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
                  >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300">
                  Project #{pIdx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={pIdx === 0}
                    onClick={() => {
                      const next = structuredClone(content);
                      const [item] = next.projects.splice(pIdx, 1);
                      next.projects.splice(pIdx - 1, 0, item);
                      emit(next, `Move ${item.title} up`);
                    }}
                    aria-label="Move project up"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-700 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pIdx === content.projects.length - 1}
                    onClick={() => {
                      const next = structuredClone(content);
                      const [item] = next.projects.splice(pIdx, 1);
                      next.projects.splice(pIdx + 1, 0, item);
                      emit(next, `Move ${item.title} down`);
                    }}
                    aria-label="Move project down"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-700 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = structuredClone(content);
                      const [removed] = next.projects.splice(pIdx, 1);
                      emit(next, `Delete project ${removed?.title ?? ""}`.trim());
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Project
                  </button>
                </div>
              </div>

              {bankProject && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-neutral-400">
                    Load length:
                  </span>
                  {(["short", "impact", "technical"] as const).map(
                    (variant) => (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => {
                          const next = structuredClone(content);
                          next.projects[pIdx].bullets =
                            resolveProjectBankBullets(bankProject, variant);
                          emit(next, `Set ${proj.title} to ${variant}`);
                        }}
                        className="rounded-md border border-neutral-300 px-2 py-0.5 text-[11px] font-semibold capitalize text-neutral-700 hover:border-brand-500 hover:text-brand-600 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-brand-400 dark:hover:text-brand-300"
                      >
                        {variant}
                      </button>
                    )
                  )}
                </div>
              )}

              <input
                type="text"
                value={proj.title}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.projects[pIdx].title = e.target.value;
                  emit(next);
                }}
                placeholder="Project title"
                className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-sm font-bold dark:border-neutral-700"
              />

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={proj.category}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.projects[pIdx].category = e.target.value;
                    emit(next);
                  }}
                  placeholder="Category tag"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={proj.duration}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.projects[pIdx].duration = e.target.value;
                    emit(next);
                  }}
                  placeholder="Duration (optional)"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
              </div>

              <input
                type="text"
                value={proj.toolsLine}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.projects[pIdx].toolsLine = e.target.value;
                  emit(next);
                }}
                placeholder="Tools / Tech line"
                className="min-h-[38px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
              />

              <input
                type="url"
                value={proj.linkUrl ?? ""}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.projects[pIdx].linkUrl = e.target.value;
                  emit(next);
                }}
                placeholder="Project URL (optional)"
                className="min-h-[38px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
              />

              <div className="space-y-1.5">
                {proj.bullets.map((b, bIdx) => (
                  <div key={bIdx} className="flex gap-1.5">
                    <textarea
                      rows={2}
                      value={b}
                      onChange={(e) => {
                        const next = structuredClone(content);
                        next.projects[pIdx].bullets[bIdx] = e.target.value;
                        emit(next);
                      }}
                      className="flex-1 rounded-lg border border-neutral-300 bg-transparent p-2 text-xs dark:border-neutral-700"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = structuredClone(content);
                        next.projects[pIdx].bullets.splice(bIdx, 1);
                        emit(next, "Delete project bullet");
                      }}
                      aria-label="Delete bullet"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.projects[pIdx].bullets.push("");
                    emit(next);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-400"
                >
                  <Plus className="h-3 w-3" /> Add Bullet
                </button>
              </div>
            </div>
                  );
                })}

          {unusedBankProjects.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-semibold text-neutral-400">
                Add another project from Project Bank:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {unusedBankProjects.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => {
                      const next = structuredClone(content);
                      next.projects.push({
                        projectId: bp.id,
                        title: bp.title,
                        category: bp.category || "Applied Project",
                        toolsLine: bp.tools.join(", "),
                        duration: bp.duration,
                        linkUrl: bp.links[0]?.url ?? "",
                        bullets:
                          bp.bullets.impact.length > 0
                            ? [...bp.bullets.impact]
                            : [...bp.bullets.technical],
                      });
                      emit(next);
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-dashed border-brand-500/40 px-3 text-xs font-medium text-brand-300 hover:bg-brand-500/10"
                  >
                    <Plus className="h-3.5 w-3.5" /> {bp.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </EditorSection>
            );
          }

          if (sectionKey === "leadership" && content.leadership.length > 0) {
            return (
              <EditorSection
                key="leadership"
                id="leadership"
                title={
                  isT2
                    ? "Extracurricular Activities"
                    : "Leadership & Extracurricular"
                }
                countLabel={`${content.leadership.length} item(s)`}
                open={openKey === "leadership"}
                onToggle={() => toggle("leadership")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.leadership = [];
                  emit(next, "Delete Extracurricular section");
                }}
                {...reorderProps}
              >
          {content.leadership.map((lead, lIdx) => (
            <div
              key={lead.id}
              className="space-y-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-neutral-400">
                  Extracurricular #{lIdx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.leadership.splice(lIdx, 1);
                    emit(next, "Delete extracurricular item");
                  }}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={lead.role}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.leadership[lIdx].role = e.target.value;
                    emit(next);
                  }}
                  placeholder="Role (e.g., Secretary)"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={lead.organization}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.leadership[lIdx].organization = e.target.value;
                    emit(next);
                  }}
                  placeholder="Organization / Club"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={lead.context}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.leadership[lIdx].context = e.target.value;
                    emit(next);
                  }}
                  placeholder="Subtitle / Context"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={lead.dateRange}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.leadership[lIdx].dateRange = e.target.value;
                    emit(next);
                  }}
                  placeholder="Date range"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
              </div>

              {lead.bullets.map((b, bIdx) => (
                <div key={bIdx} className="flex gap-1.5">
                  <textarea
                    rows={2}
                    value={b}
                    onChange={(e) => {
                      const next = structuredClone(content);
                      next.leadership[lIdx].bullets[bIdx] = e.target.value;
                      emit(next);
                    }}
                    className="flex-1 rounded-lg border border-neutral-300 bg-transparent p-2 text-xs dark:border-neutral-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = structuredClone(content);
                      next.leadership[lIdx].bullets.splice(bIdx, 1);
                      emit(next, "Delete extracurricular bullet");
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.leadership[lIdx].bullets.push("");
                  emit(next);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-400"
              >
                <Plus className="h-3 w-3" /> Add Bullet
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const next = structuredClone(content);
              next.leadership.push({
                id: `lead-${Date.now()}`,
                role: "",
                organization: "",
                context: "",
                dateRange: "",
                bullets: [""],
              });
              emit(next);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-700 px-3 text-xs font-semibold text-brand-400"
          >
            <Plus className="h-3.5 w-3.5" /> Add Leadership / Extracurricular
          </button>
        </EditorSection>
            );
          }

          if (
            sectionKey === "achievements" &&
            (content.achievements.length > 0 ||
              content.certifications.length > 0)
          ) {
            return (
              <EditorSection
                key="achievements"
                id="achievements"
                title="Achievements & Certifications"
                countLabel={`${content.achievements.length + content.certifications.length} item(s)`}
                open={openKey === "achievements"}
                onToggle={() => toggle("achievements")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.achievements = [];
                  next.certifications = [];
                  emit(next, "Delete Achievements section");
                }}
                {...reorderProps}
              >
          {content.certifications.map((cert, cIdx) => (
            <div
              key={cert.id}
              className="grid gap-2 rounded-xl border border-neutral-800 p-3 sm:grid-cols-[1fr_1fr_80px_auto]"
            >
              <input
                type="text"
                value={cert.name}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.certifications[cIdx].name = e.target.value;
                  emit(next);
                }}
                placeholder="Certification name"
                className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
              />
              <input
                type="text"
                value={cert.issuer}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.certifications[cIdx].issuer = e.target.value;
                  emit(next);
                }}
                placeholder="Issuer"
                className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
              />
              <input
                type="text"
                value={cert.date}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.certifications[cIdx].date = e.target.value;
                  emit(next);
                }}
                placeholder="Date"
                className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2 text-xs dark:border-neutral-700"
              />
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.certifications.splice(cIdx, 1);
                  emit(next, "Delete certification");
                }}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {content.achievements.map((ach, aIdx) => (
            <div
              key={ach.id}
              className="grid gap-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800 sm:grid-cols-[1fr_2fr_76px_auto]"
            >
              <input
                type="text"
                value={ach.label}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.achievements[aIdx].label = e.target.value;
                  emit(next);
                }}
                placeholder="Title"
                className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
              />
              <input
                type="text"
                value={ach.description}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.achievements[aIdx].description = e.target.value;
                  emit(next);
                }}
                placeholder="Description"
                className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
              />
              <input
                type="text"
                value={ach.year}
                onChange={(e) => {
                  const next = structuredClone(content);
                  next.achievements[aIdx].year = e.target.value;
                  emit(next);
                }}
                placeholder="Year"
                className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2 text-xs dark:border-neutral-700"
              />
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.achievements.splice(aIdx, 1);
                  emit(next, "Delete achievement");
                }}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const next = structuredClone(content);
                next.achievements.push({
                  id: `ach-${Date.now()}`,
                  label: "",
                  description: "",
                  year: "2026",
                });
                emit(next);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-700 px-3 text-xs font-semibold text-brand-400"
            >
              <Plus className="h-3.5 w-3.5" /> Add Achievement
            </button>
            <button
              type="button"
              onClick={() => {
                const next = structuredClone(content);
                next.certifications.push({
                  id: `cert-${Date.now()}`,
                  name: "",
                  issuer: "",
                  date: "2026",
                  url: "",
                });
                emit(next);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-700 px-3 text-xs font-semibold text-brand-400"
            >
              <Plus className="h-3.5 w-3.5" /> Add Certification
            </button>
          </div>
        </EditorSection>
            );
          }

          if (sectionKey === "skills" && hasSkillsSection) {
            return (
              <EditorSection
                key="skills"
                id="skills"
                title={
                  isT2 ? "Technical Skills" : "Technical Skills & Coursework"
                }
                countLabel={
                  isT2
                    ? `${content.skills.length} group(s)`
                    : `${content.skills.length} group(s) · ${content.relevantCoursework.length} courses`
                }
                open={openKey === "skills"}
                onToggle={() => toggle("skills")}
                onDeleteSection={() => {
                  const next = structuredClone(content);
                  next.skills = [];
                  if (!isT2) {
                    next.relevantCoursework = [];
                  }
                  emit(next, "Delete Skills section");
                }}
                {...reorderProps}
              >
          {content.skills.map((group, gIdx) => (
            <div
              key={group.id}
              className="space-y-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={group.category}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.skills[gIdx].category = e.target.value;
                    emit(next);
                  }}
                  className="min-h-[36px] flex-1 rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.skills.splice(gIdx, 1);
                    emit(next, `Delete skill group ${group.category}`);
                  }}
                  className="text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() => {
                        const next = structuredClone(content);
                        next.skills[gIdx].items = next.skills[gIdx].items.filter(
                          (i) => i !== item
                        );
                        emit(next, `Remove skill ${item}`);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput[group.id] ?? ""}
                  onChange={(e) =>
                    setSkillInput((prev) => ({
                      ...prev,
                      [group.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const raw = (skillInput[group.id] ?? "").trim();
                      if (!raw) return;
                      const next = structuredClone(content);
                      const parts = raw
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      next.skills[gIdx].items = Array.from(
                        new Set([...next.skills[gIdx].items, ...parts])
                      );
                      emit(next);
                      setSkillInput((prev) => ({ ...prev, [group.id]: "" }));
                    }
                  }}
                  placeholder="Add skill(s), comma separated"
                  className="min-h-[38px] flex-1 rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    const raw = (skillInput[group.id] ?? "").trim();
                    if (!raw) return;
                    const next = structuredClone(content);
                    const parts = raw
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    next.skills[gIdx].items = Array.from(
                      new Set([...next.skills[gIdx].items, ...parts])
                    );
                    emit(next);
                    setSkillInput((prev) => ({ ...prev, [group.id]: "" }));
                  }}
                  className="min-h-[38px] rounded-lg bg-neutral-800 px-3 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              const next = structuredClone(content);
              next.skills.push({
                id: `sk-${Date.now()}`,
                category: "Additional Skills",
                items: [],
              });
              emit(next);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-700 px-3 text-xs font-semibold text-brand-400"
          >
            <Plus className="h-3.5 w-3.5" /> Add Skill Group
          </button>

          {/* Coursework (inline inside Skills for Template 1) */}
          {!isT2 && (
            <div className="space-y-2 border-t border-neutral-800 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Relevant Coursework</span>
                {content.relevantCoursework.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = structuredClone(content);
                      next.relevantCoursework = [];
                      emit(next, "Clear coursework");
                    }}
                    className="text-[11px] font-semibold text-rose-400"
                  >
                    Clear Coursework
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {content.relevantCoursework.map((course) => (
                  <span
                    key={course}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-300"
                  >
                    {course}
                    <button
                      type="button"
                      onClick={() => {
                        const next = structuredClone(content);
                        next.relevantCoursework =
                          next.relevantCoursework.filter((c) => c !== course);
                        emit(next);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={courseworkInput}
                  onChange={(e) => setCourseworkInput(e.target.value)}
                  placeholder="Add coursework..."
                  className="min-h-[38px] flex-1 rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    const raw = courseworkInput.trim();
                    if (!raw) return;
                    const next = structuredClone(content);
                    next.relevantCoursework = Array.from(
                      new Set([...next.relevantCoursework, raw])
                    );
                    emit(next);
                    setCourseworkInput("");
                  }}
                  className="min-h-[38px] rounded-lg bg-neutral-800 px-3 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </EditorSection>
            );
          }

          return null;
        })}
      </div>

      {/* Restore Deleted Sections Bar */}
      {(content.education.length === 0 ||
        (isT2 && content.relevantCoursework.length === 0) ||
        content.experience.length === 0 ||
        content.projects.length === 0 ||
        content.leadership.length === 0 ||
        (content.achievements.length === 0 &&
          content.certifications.length === 0) ||
        !hasSkillsSection) && (
        <div className="rounded-2xl border border-dashed border-neutral-300 p-3 dark:border-neutral-700">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            Removed / Empty Sections (Tap to Restore)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {content.education.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.education = structuredClone(profile.education);
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" /> Education
              </button>
            )}
            {isT2 && content.relevantCoursework.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.relevantCoursework = [...profile.coursework];
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" /> Relevant Coursework
              </button>
            )}
            {content.experience.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.experience = structuredClone(profile.experience);
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" /> Experience
              </button>
            )}
            {content.projects.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.projects = availableProjects.slice(0, 3).map((bp) => ({
                    projectId: bp.id,
                    title: bp.title,
                    category: bp.category || "Applied Project",
                    toolsLine: bp.tools.join(", "),
                    duration: bp.duration,
                    linkUrl: bp.links[0]?.url ?? "",
                    bullets:
                      bp.bullets.impact.length > 0
                        ? [...bp.bullets.impact]
                        : [...bp.bullets.technical],
                  }));
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" /> Projects
              </button>
            )}
            {content.leadership.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.leadership = structuredClone(profile.leadership);
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" /> Leadership / Extracurricular
              </button>
            )}
            {(content.achievements.length === 0 &&
              content.certifications.length === 0) && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.achievements = structuredClone(profile.achievements);
                  next.certifications = structuredClone(profile.certifications);
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" /> Achievements & Certs
              </button>
            )}
            {!hasSkillsSection && (
              <button
                type="button"
                onClick={() => {
                  const next = structuredClone(content);
                  next.skills = structuredClone(profile.skills);
                  if (!isT2) {
                    next.relevantCoursework = [...profile.coursework];
                  }
                  emit(next);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" />{" "}
                {isT2 ? "Technical Skills" : "Skills & Coursework"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Save Bar in Edit Tab */}
      {onSave && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white p-3.5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          <div className="min-w-0 flex-1 text-xs">
            {savedNotice ? (
              <p className="font-medium text-emerald-600 dark:text-emerald-400">
                {savedNotice}
              </p>
            ) : (
              <p className="text-neutral-500 dark:text-neutral-400">
                Save your edited resume to the tracker before exporting or closing.
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {effectiveCanUndo && (
              <button
                type="button"
                onClick={handleUndoClick}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-brand-500/40 bg-brand-600/10 px-3 text-xs font-semibold text-brand-600 hover:bg-brand-600/20 dark:text-brand-300"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSave()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
