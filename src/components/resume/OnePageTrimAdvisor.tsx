"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Scissors,
  Trash2,
} from "lucide-react";
import {
  applySelectedTrimDrops,
  buildSectionTrimSuggestions,
  fitResumeToOnePage,
  type TrimSuggestion,
  type TrimSuggestionSection,
} from "@/lib/resume/fit-check";
import type { JdAnalysis, TailoredResumeContent } from "@/types/models";

interface OnePageTrimAdvisorProps {
  content: TailoredResumeContent;
  analysis?: JdAnalysis | null;
  jdText?: string;
  domOverflow?: boolean;
  defaultExpanded?: boolean;
  onApplyDrop: (nextContent: TailoredResumeContent, label: string) => void;
  onSwitchToShort?: () => void;
  onOpenEdit?: () => void;
}

const SECTION_ORDER: TrimSuggestionSection[] = [
  "projects",
  "skills",
  "achievements",
  "leadership",
  "experience",
];

export function OnePageTrimAdvisor({
  content,
  analysis,
  jdText = "",
  domOverflow = false,
  defaultExpanded = false,
  onApplyDrop,
  onSwitchToShort,
  onOpenEdit,
}: OnePageTrimAdvisorProps) {
  const fitInfo = useMemo(() => fitResumeToOnePage(content), [content]);
  const isOverflowing = !fitInfo.fits || domOverflow;

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const suggestions = useMemo(() => {
    if (!isOverflowing) return [];
    return buildSectionTrimSuggestions(content, analysis, jdText);
  }, [isOverflowing, content, analysis, jdText]);

  const validSelectedIds = useMemo(() => {
    const valid = new Set(suggestions.map((s) => s.id));
    return selectedIds.filter((id) => valid.has(id));
  }, [selectedIds, suggestions]);

  const groupedSuggestions = useMemo(() => {
    const map = new Map<
      TrimSuggestionSection,
      { title: string; items: TrimSuggestion[] }
    >();
    for (const s of suggestions) {
      const existing = map.get(s.section);
      if (existing) {
        existing.items.push(s);
      } else {
        map.set(s.section, { title: s.sectionTitle, items: [s] });
      }
    }
    return SECTION_ORDER.map((sec) => {
      const entry = map.get(sec);
      return entry ? { section: sec, ...entry } : null;
    }).filter(
      (g): g is { section: TrimSuggestionSection; title: string; items: TrimSuggestion[] } =>
        Boolean(g)
    );
  }, [suggestions]);

  const simulatedFit = useMemo(() => {
    if (validSelectedIds.length === 0) return null;
    const trimmed = applySelectedTrimDrops(content, validSelectedIds);
    return fitResumeToOnePage(trimmed);
  }, [content, validSelectedIds]);

  if (!isOverflowing) return null;

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleDropSelected() {
    if (validSelectedIds.length === 0) return;
    const next = applySelectedTrimDrops(content, validSelectedIds);
    const count = validSelectedIds.length;
    setSelectedIds([]);
    onApplyDrop(
      next,
      `Dropped ${count} trimmed item${count === 1 ? "" : "s"} for 1-page fit`
    );
  }

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="min-w-0">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Resume exceeds 1 page ({fitInfo.fillPercent}% full
              {fitInfo.overflowPt > 0 ? ` · ~${fitInfo.overflowPt} pt over` : ""})
            </p>
            <p className="mt-0.5 text-[11px] text-amber-800/90 dark:text-amber-200/80">
              Nothing was auto-dropped. Choose low-relevance items below to
              drop, switch to Short bullets, or trim manually in Edit.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {suggestions.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-amber-600 px-3 text-[11px] font-semibold text-white hover:bg-amber-500"
          >
            <Scissors className="h-3.5 w-3.5" />
            {expanded
              ? "Hide Trim Options"
              : `Choose What to Drop (${suggestions.length})`}
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        {onSwitchToShort && content.bulletStyle !== "short" && (
          <button
            type="button"
            onClick={onSwitchToShort}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-600/40 bg-white/80 px-3 text-[11px] font-semibold text-amber-900 hover:bg-white dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
          >
            Try Short Bullets
          </button>
        )}

        {onOpenEdit && (
          <button
            type="button"
            onClick={onOpenEdit}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-600/40 bg-white/80 px-3 text-[11px] font-semibold text-amber-900 hover:bg-white dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
          >
            <Pencil className="h-3 w-3" />
            Trim in Edit Tab
          </button>
        )}
      </div>

      {expanded && groupedSuggestions.length > 0 && (
        <div className="mt-3 space-y-3 border-t border-amber-500/30 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center gap-1.5 text-[11px]">
              {simulatedFit ? (
                simulatedFit.fits ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      After dropping {validSelectedIds.length}: Fits 1 Page (
                      {simulatedFit.fillPercent}%)
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-amber-600 dark:text-amber-300">
                    After dropping {validSelectedIds.length}: still ~
                    {simulatedFit.overflowPt} pt over ({simulatedFit.fillPercent}%)
                  </span>
                )
              ) : (
                <span className="text-neutral-500 dark:text-neutral-400">
                  Select irrelevant skills, achievements, projects, or bullets to
                  remove:
                </span>
              )}
            </div>

            {validSelectedIds.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] font-medium text-neutral-500 hover:underline dark:text-neutral-400"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleDropSelected}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-rose-600 px-3 text-[11px] font-semibold text-white hover:bg-rose-500"
                >
                  <Trash2 className="h-3 w-3" />
                  Drop Selected ({validSelectedIds.length})
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {groupedSuggestions.map((group) => (
              <div
                key={group.section}
                className="space-y-1.5 rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                  {group.title}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const checked = validSelectedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleId(item.id)}
                        className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition ${
                          checked
                            ? "border-rose-500/60 bg-rose-500/10"
                            : "border-neutral-200 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-rose-500 bg-rose-600 text-white"
                              : "border-neutral-400 dark:border-neutral-600"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                              {item.label}
                            </span>
                            <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              ~{item.estimatedSavePt} pt
                            </span>
                          </div>
                          {item.detail && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                              {item.detail}
                            </p>
                          )}
                          <p className="mt-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                            {item.reason}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
