"use client";

import React, { useMemo } from "react";
import { Award, BarChart3, TrendingUp } from "lucide-react";
import { computeDashboardMetrics } from "@/lib/analytics/insights";
import type {
  Application,
  ApplicationStatus,
  Project,
} from "@/types/models";

interface AnalyticsDashboardProps {
  applications: Application[];
  projects: Project[];
}

const STATUS_ORDER: ApplicationStatus[] = [
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
];

const STATUS_BAR_COLORS: Record<ApplicationStatus, string> = {
  Saved: "bg-neutral-600",
  Applied: "bg-emerald-600",
  Assessment: "bg-amber-500",
  Interview: "bg-teal-400",
  Offer: "bg-emerald-400",
  Rejected: "bg-rose-500",
};

export function AnalyticsDashboard({
  applications,
  projects,
}: AnalyticsDashboardProps) {
  const metrics = useMemo(
    () => computeDashboardMetrics(applications, projects),
    [applications, projects]
  );

  const maxWeekly = Math.max(
    1,
    ...metrics.weeklyApplications.map((w) => w.count)
  );

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-brand-400" />
          <h2 className="text-sm font-bold">Application Analytics</h2>
        </div>
        <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
          <TrendingUp className="h-3.5 w-3.5" />
          {metrics.responseRatePct}% Response Rate
        </div>
      </div>

      {/* Applications per Week */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-neutral-400">
          <span>Applications per week (last 6 weeks)</span>
          <span>{metrics.appliedOrBeyondCount} applied+</span>
        </div>
        <div className="grid grid-cols-6 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-black">
          {metrics.weeklyApplications.map((w) => {
            const pct = Math.round((w.count / maxWeekly) * 100);
            return (
              <div
                key={w.weekStart}
                className="flex flex-col items-center gap-1.5"
              >
                <span className="text-[11px] font-bold text-neutral-800 dark:text-neutral-200">
                  {w.count}
                </span>
                <div className="flex h-20 w-full items-end justify-center rounded-md bg-neutral-200/80 p-1 dark:bg-neutral-900">
                  <div
                    style={{ height: `${Math.max(8, pct)}%` }}
                    className={`w-full rounded-sm transition-all ${
                      w.count > 0
                        ? "bg-brand-600 dark:bg-brand-500"
                        : "bg-neutral-300 dark:bg-neutral-800"
                    }`}
                  />
                </div>
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                  {w.weekLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Counts by Status */}
      <div className="space-y-2">
        <p className="text-[11px] text-neutral-400">Counts by Status</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {STATUS_ORDER.map((status) => (
            <div
              key={status}
              className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-black"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${STATUS_BAR_COLORS[status]}`}
                />
                <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                  {status}
                </span>
              </div>
              <p className="mt-1 text-base font-bold text-neutral-900 dark:text-neutral-100">
                {metrics.statusCounts[status]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Best Performing Project Combinations */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
          <Award className="h-3.5 w-3.5 text-amber-400" />
          <span>Best-Performing Project Combinations</span>
        </div>

        {metrics.topProjectCombos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-800 p-3 text-xs text-neutral-500">
            Mark applications as Applied / Assessment / Interview to see which
            project combinations get the highest response rate.
          </p>
        ) : (
          <div className="space-y-2">
            {metrics.topProjectCombos.map((combo, idx) => (
              <div
                key={combo.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-neutral-800 dark:bg-black"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-neutral-900 dark:text-neutral-200">
                    #{idx + 1} · {combo.projectTitles.join(" + ")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    {combo.responses} response{combo.responses === 1 ? "" : "s"}{" "}
                    out of {combo.totalApplied} applied
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-300">
                  {combo.responseRatePct}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
