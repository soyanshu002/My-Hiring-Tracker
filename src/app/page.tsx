"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  FolderGit2,
  KanbanSquare,
  PlusCircle,
  UserCircle2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { AnalyticsDashboard } from "@/components/dashboard/AnalyticsDashboard";
import {
  addDaysToIsoDate,
  getFollowUpBuckets,
} from "@/lib/analytics/insights";

export default function HomePage() {
  const { db, dataLoading, saveApplication } = useApp();

  const projectCount = db?.projects.length ?? 0;
  const apps = db?.applications ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const { overdue, upcoming } = getFollowUpBuckets(apps, today);

  async function shiftFollowUp(appId: string, daysFromToday: number) {
    const target = apps.find((a) => a.id === appId);
    if (!target) return;
    await saveApplication({
      ...target,
      followUpDate: addDaysToIsoDate(today, daysFromToday),
    });
  }

  return (
    <div className="space-y-4 pb-6">
      <section className="uc-hero rounded-2xl border border-neutral-800 bg-[#0F0F12] p-5 text-white shadow-sm">
        <p className="inline-flex items-center rounded-md bg-[#6E42E5]/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#C4B5FD]">
          ApplyEasy Assistant
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
          Hey {db?.profile.name?.split(" ")[0] ?? "there"}
        </h1>
        <p className="mt-1 text-sm text-neutral-300">
          Paste or share a job description to rank your best projects, tailor a
          1-page resume, and track every application.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
            <p className="text-xl font-extrabold text-white">
              {dataLoading ? "…" : projectCount}
            </p>
            <p className="text-[11px] text-neutral-300">Projects</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
            <p className="text-xl font-extrabold text-white">
              {dataLoading ? "…" : apps.length}
            </p>
            <p className="text-[11px] text-neutral-300">Applications</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
            <p className="text-xl font-extrabold text-white">
              {dataLoading ? "…" : overdue.length}
            </p>
            <p className="text-[11px] text-neutral-300">Overdue</p>
          </div>
        </div>
      </section>

      {/* Overdue Follow-Ups */}
      {overdue.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <CalendarClock className="h-4 w-4" />
              Overdue Follow-Ups ({overdue.length})
            </div>
            <span className="text-[11px] text-amber-200/80">
              7-day reminder
            </span>
          </div>

          <div className="space-y-2">
            {overdue.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-white px-3 py-2.5 text-xs dark:border-neutral-800 dark:bg-black/70"
              >
                <Link
                  href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                  className="min-w-0 flex-1"
                >
                  <p className="font-bold text-neutral-900 dark:text-neutral-100">
                    {app.company} — {app.role}
                  </p>
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Due {app.followUpDate} · {app.status}
                  </p>
                </Link>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void shiftFollowUp(app.id, 3)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <Clock className="h-3 w-3" />
                    +3d
                  </button>
                  <button
                    type="button"
                    onClick={() => void shiftFollowUp(app.id, 7)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-brand-600 px-2.5 text-[11px] font-semibold text-white hover:bg-brand-500"
                  >
                    <Check className="h-3 w-3" />
                    Followed Up
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Follow-Ups */}
      {upcoming.length > 0 && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <p className="mb-2 text-xs font-bold text-neutral-700 dark:text-neutral-300">
            Upcoming Follow-Ups (Next 7 Days)
          </p>
          <div className="space-y-1.5">
            {upcoming.map((app) => (
              <Link
                key={app.id}
                href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
                className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-black"
              >
                <span className="text-neutral-900 dark:text-neutral-100">
                  <strong>{app.company}</strong> — {app.role}
                </span>
                <span className="text-neutral-500 dark:text-neutral-400">
                  {app.followUpDate}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/add-jd"
          className="flex min-h-[76px] items-center justify-between rounded-2xl border border-brand-500/40 bg-white p-4 transition hover:border-brand-500 dark:bg-neutral-950"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600/20 text-brand-400">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Add & Analyze JD</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Paste text, URL, or screenshot
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400" />
        </Link>

        <Link
          href="/tracker"
          className="flex min-h-[76px] items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 text-teal-400">
              <KanbanSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Application Tracker</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Swipeable Kanban & search list
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400" />
        </Link>

        <Link
          href="/projects"
          className="flex min-h-[76px] items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <FolderGit2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Project Bank</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                CRUD, reorder & AI raw import
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400" />
        </Link>

        <Link
          href="/profile"
          className="flex min-h-[76px] items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <UserCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Profile & AI Key</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Education, skills & Gemini setup
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400" />
        </Link>
      </section>

      {/* Analytics Dashboard */}
      <AnalyticsDashboard
        applications={apps}
        projects={db?.projects ?? []}
      />
    </div>
  );
}
