"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Download,
  FileCheck2,
  FileText,
  KanbanSquare,
  List,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { AddPastApplicationModal } from "@/components/tracker/AddPastApplicationModal";
import { downloadSavedResumeVersion } from "@/lib/resume/client-pdf";
import type { ApplicationStatus, ResumeVersion } from "@/types/models";

const STATUSES: ApplicationStatus[] = [
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
];

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  Saved:
    "bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200",
  Applied:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  Assessment:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  Interview:
    "bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300",
  Offer:
    "bg-emerald-200 text-emerald-900 dark:bg-emerald-500/30 dark:text-emerald-200",
  Rejected:
    "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300",
};

export default function TrackerPage() {
  const { db, updateApplicationStatus } = useApp();
  const [view, setView] = useState<"kanban" | "list" | "resumes">("kanban");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "All">(
    "All"
  );
  const [dateFilter, setDateFilter] = useState<
    "all" | "7d" | "30d" | "overdue"
  >("all");
  const [downloadingAppId, setDownloadingAppId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [addPastOpen, setAddPastOpen] = useState(false);
  const [trackerNotice, setTrackerNotice] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const analysisByAppId = useMemo(
    () => new Map((db?.jdAnalyses ?? []).map((a) => [a.applicationId, a])),
    [db?.jdAnalyses]
  );

  const resumeByAppId = useMemo(() => {
    const map = new Map<string, ResumeVersion>();
    const versions = db?.resumeVersions ?? [];
    for (const r of versions) {
      map.set(r.applicationId, r);
    }
    for (const app of db?.applications ?? []) {
      if (app.resumeVersionId) {
        const exact = versions.find((r) => r.id === app.resumeVersionId);
        if (exact) map.set(app.id, exact);
      }
    }
    return map;
  }, [db?.resumeVersions, db?.applications]);

  async function handleQuickDownload(appId: string, version: ResumeVersion) {
    setDownloadError(null);
    setDownloadingAppId(appId);
    try {
      await downloadSavedResumeVersion(version);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Failed to download resume"
      );
    } finally {
      setDownloadingAppId(null);
    }
  }

  const filteredApps = useMemo(() => {
    const apps = db?.applications ?? [];
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();

    return apps.filter((app) => {
      if (statusFilter !== "All" && app.status !== statusFilter) return false;
      if (q) {
        const hay =
          `${app.company} ${app.role} ${app.location} ${app.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dateFilter === "7d") {
        const diff = nowMs - new Date(app.dateSaved).getTime();
        if (diff > 7 * 86400 * 1000) return false;
      } else if (dateFilter === "30d") {
        const diff = nowMs - new Date(app.dateSaved).getTime();
        if (diff > 30 * 86400 * 1000) return false;
      } else if (dateFilter === "overdue") {
        if (
          !app.followUpDate ||
          app.followUpDate > today ||
          app.status === "Rejected" ||
          app.status === "Offer"
        ) {
          return false;
        }
      }
      return true;
    });
  }, [db?.applications, search, statusFilter, dateFilter, today]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            Application Tracker
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {filteredApps.length} application
            {filteredApps.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="grid grid-cols-3 rounded-xl border border-neutral-200 bg-white p-0.5 dark:border-neutral-800 dark:bg-neutral-950">
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                view === "kanban"
                  ? "bg-brand-600 text-white"
                  : "text-neutral-400"
              }`}
            >
              <KanbanSquare className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                view === "list" ? "bg-brand-600 text-white" : "text-neutral-400"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setView("resumes")}
              className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                view === "resumes"
                  ? "bg-brand-600 text-white"
                  : "text-neutral-400"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Resumes
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAddPastOpen(true)}
            title="Add previously applied company & optional resume"
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100 dark:hover:bg-neutral-800"
          >
            <Plus className="h-4 w-4 text-brand-500" />
            <span>Add Applied</span>
          </button>

          <Link
            href="/add-jd"
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-brand-600 px-3.5 text-xs font-semibold text-white hover:bg-brand-500"
          >
            <Plus className="h-4 w-4" />
            Add JD
          </Link>
        </div>
      </div>

      {trackerNotice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
          <span>{trackerNotice}</span>
          <button
            type="button"
            onClick={() => setTrackerNotice(null)}
            className="shrink-0 font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, role, location..."
              className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950"
            />
          </div>

          <select
            value={dateFilter}
            onChange={(e) =>
              setDateFilter(
                e.target.value as "all" | "7d" | "30d" | "overdue"
              )
            }
            aria-label="Filter by date"
            className="min-h-[44px] rounded-xl border border-neutral-200 bg-white px-3 text-xs font-medium dark:border-neutral-800 dark:bg-neutral-950"
          >
            <option value="all">All Dates</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="overdue">Overdue Follow-Up</option>
          </select>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(["All", ...STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                statusFilter === st
                  ? "bg-brand-600 text-white"
                  : "border border-neutral-200 bg-white text-neutral-400 dark:border-neutral-800 dark:bg-neutral-950"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filteredApps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center dark:border-neutral-800">
          <p className="text-sm font-medium text-neutral-400">
            No applications yet.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setAddPastOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-xs font-semibold dark:border-neutral-700 dark:bg-neutral-950"
            >
              <Plus className="h-4 w-4 text-brand-500" />
              Add Applied Company
            </button>
            <Link
              href="/add-jd"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Analyze your first JD
            </Link>
          </div>
        </div>
      ) : view === "kanban" ? (
        /* Swipeable Mobile Kanban Columns */
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4">
          {STATUSES.filter(
            (st) => statusFilter === "All" || st === statusFilter
          ).map((status) => {
            const colApps = filteredApps.filter((a) => a.status === status);
            return (
              <div
                key={status}
                className="w-[84vw] max-w-[320px] shrink-0 snap-start rounded-2xl border border-neutral-200 bg-white/70 p-3 dark:border-neutral-800 dark:bg-neutral-950/70"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_BADGE[status]}`}
                  >
                    {status}
                  </span>
                  <span className="text-xs font-semibold text-neutral-400">
                    {colApps.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colApps.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-neutral-800 py-6 text-center text-xs text-neutral-500">
                      Empty
                    </p>
                  ) : (
                    colApps.map((app) => {
                      const analysis = analysisByAppId.get(app.id);
                      const savedResume = resumeByAppId.get(app.id);
                      const isOverdue =
                        Boolean(app.followUpDate) &&
                        app.followUpDate! <= today &&
                        app.status !== "Rejected" &&
                        app.status !== "Offer";

                      return (
                        <div
                          key={app.id}
                          className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-neutral-800 dark:bg-black"
                        >
                          <Link
                            href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                            className="block space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-bold leading-snug">
                                {app.company}
                              </h3>
                              {analysis && (
                                <span className="shrink-0 rounded-md bg-brand-600/20 px-1.5 py-0.5 text-[11px] font-bold text-brand-300">
                                  {analysis.matchScore}%
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-neutral-400">{app.role}</p>
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-neutral-500">
                              <span>{app.source}</span>
                              {app.followUpDate && (
                                <span
                                  className={`inline-flex items-center gap-1 ${
                                    isOverdue ? "text-amber-400 font-semibold" : ""
                                  }`}
                                >
                                  <CalendarClock className="h-3 w-3" />
                                  {app.followUpDate}
                                </span>
                              )}
                            </div>
                            {savedResume && (
                              <p className="mt-1 flex items-center gap-1 truncate text-[11px] font-medium text-emerald-300">
                                <FileCheck2 className="h-3 w-3 shrink-0" />
                                <span className="truncate">
                                  {savedResume.pdfFileName}
                                </span>
                              </p>
                            )}
                          </Link>

                          <div className="mt-2.5 border-t border-neutral-800 pt-2">
                            <select
                              value={app.status}
                              onChange={(e) =>
                                void updateApplicationStatus(
                                  app.id,
                                  e.target.value as ApplicationStatus
                                )
                              }
                              aria-label={`Move ${app.company} status`}
                              className="min-h-[36px] w-full rounded-lg border border-neutral-300 bg-transparent px-2 text-xs dark:border-neutral-700"
                            >
                              {STATUSES.map((s) => (
                                <option
                                  key={s}
                                  value={s}
                                  className="bg-neutral-950"
                                >
                                  Move to: {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "list" ? (
        /* List View */
        <div className="space-y-2.5">
          {filteredApps.map((app) => {
            const analysis = analysisByAppId.get(app.id);
            const savedResume = resumeByAppId.get(app.id);
            const isOverdue =
              Boolean(app.followUpDate) &&
              app.followUpDate! <= today &&
              app.status !== "Rejected" &&
              app.status !== "Offer";

            return (
              <Link
                key={app.id}
                href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                className="block rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">{app.company}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[app.status]}`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-neutral-300">{app.role}</p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {app.source} · Saved {app.dateSaved}
                      {app.location ? ` · ${app.location}` : ""}
                    </p>
                  </div>

                  {analysis && (
                    <span className="rounded-xl bg-brand-600/20 px-2.5 py-1 text-xs font-bold text-brand-300">
                      {analysis.matchScore}%
                    </span>
                  )}
                </div>

                {savedResume && (
                  <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                    <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Submitted resume: {savedResume.pdfFileName}
                    </span>
                  </p>
                )}

                {app.followUpDate && (
                  <p
                    className={`mt-2 inline-flex items-center gap-1.5 text-xs ${
                      isOverdue
                        ? "font-semibold text-amber-400"
                        : "text-neutral-400"
                    }`}
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Follow-up: {app.followUpDate}
                    {isOverdue ? " (Overdue)" : ""}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      ) : (
        /* Submitted Resumes by Company View */
        <div className="space-y-2.5">
          {downloadError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {downloadError}
            </div>
          )}
          {filteredApps.map((app) => {
            const savedResume = resumeByAppId.get(app.id);
            const templateLabel = savedResume
              ? savedResume.pdfFilePath.startsWith("uploaded://")
                ? "Uploaded PDF"
                : savedResume.generatedContent.templateId === "template_2"
                  ? "Template 2 (Academic)"
                  : "Template 1 (Classic Blue)"
              : null;

            return (
              <div
                key={app.id}
                className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                        className="text-base font-bold hover:text-brand-400"
                      >
                        {app.company}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[app.status]}`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-300">{app.role}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {app.dateApplied
                        ? `Applied ${app.dateApplied}`
                        : `Saved ${app.dateSaved}`}{" "}
                      · {app.source}
                    </p>
                  </div>
                </div>

                {savedResume ? (
                  <div className="mt-3 rounded-xl border border-neutral-800 bg-black p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                          <FileCheck2 className="h-4 w-4 shrink-0" />
                          <span className="truncate">
                            {savedResume.pdfFileName}
                          </span>
                        </p>
                        <p className="mt-1 text-[11px] text-neutral-400">
                          {templateLabel} · Saved{" "}
                          {new Date(savedResume.createdAt).toLocaleDateString()}
                        </p>
                        {savedResume.generatedContent.projects.length > 0 && (
                          <p className="mt-1 text-[11px] text-neutral-400">
                            Projects:{" "}
                            {savedResume.generatedContent.projects
                              .map((p) => p.title)
                              .join(", ")}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={downloadingAppId === app.id}
                          onClick={() =>
                            void handleQuickDownload(app.id, savedResume)
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
                        >
                          {downloadingAppId === app.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          Download PDF
                        </button>
                        <Link
                          href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-neutral-700 px-3 text-xs font-semibold text-neutral-200 hover:bg-neutral-800"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-800 bg-black/50 p-3">
                    <span className="text-xs text-neutral-400">
                      No resume attached to this company yet.
                    </span>
                    <div className="flex gap-2">
                      <Link
                        href={`/tracker/resume?id=${encodeURIComponent(app.id)}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Generate
                      </Link>
                      <Link
                        href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                        className="inline-flex min-h-[34px] items-center rounded-lg border border-neutral-700 px-3 text-xs font-semibold text-neutral-200"
                      >
                        Upload PDF
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {addPastOpen && (
        <AddPastApplicationModal
          onClose={() => setAddPastOpen(false)}
          onSaved={(msg) => setTrackerNotice(msg)}
        />
      )}
    </div>
  );
}
