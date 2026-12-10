import { describe, expect, it } from "vitest";
import {
  addDaysToIsoDate,
  buildFollowUpIcs,
  computeDashboardMetrics,
  getFollowUpBuckets,
} from "@/lib/analytics/insights";
import { parseSharedJobPayload } from "@/lib/pwa/share-parser";
import { SEED_PROJECTS } from "@/lib/seed-data";
import type { Application } from "@/types/models";

function makeApp(overrides: Partial<Application>): Application {
  return {
    id: "app-1",
    company: "Razorpay",
    role: "Data Analyst Intern",
    jdText: "SQL Python",
    jdUrl: "https://linkedin.com/jobs/view/123",
    location: "Bengaluru",
    source: "LinkedIn",
    status: "Applied",
    dateSaved: "2026-12-01",
    dateApplied: "2026-12-01",
    followUpDate: "2026-12-08",
    selectedProjectIds: ["proj-blast-furnace", "proj-financial-forecasting"],
    resumeVersionId: null,
    contactPerson: "Ananya",
    notes: "",
    stipendOrSalary: "40k",
    statusHistory: [],
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("Phase 4: Analytics, Follow-Ups & Web Share Target", () => {
  it("computes dashboard metrics, response rate, and top project combinations", () => {
    const apps: Application[] = [
      makeApp({
        id: "a1",
        status: "Interview",
        dateApplied: "2026-12-07",
        selectedProjectIds: ["proj-blast-furnace", "proj-financial-forecasting"],
      }),
      makeApp({
        id: "a2",
        status: "Applied",
        dateApplied: "2026-12-08",
        selectedProjectIds: ["proj-blast-furnace", "proj-financial-forecasting"],
      }),
      makeApp({
        id: "a3",
        status: "Rejected",
        dateApplied: "2026-12-02",
        selectedProjectIds: ["proj-price-optimization"],
      }),
      makeApp({
        id: "a4",
        status: "Saved",
        dateApplied: null,
        selectedProjectIds: ["proj-bubble-cv"],
      }),
    ];

    const metrics = computeDashboardMetrics(
      apps,
      SEED_PROJECTS,
      new Date("2026-12-09T12:00:00Z")
    );

    expect(metrics.totalApplications).toBe(4);
    expect(metrics.appliedOrBeyondCount).toBe(3);
    expect(metrics.responseCount).toBe(1);
    expect(metrics.responseRatePct).toBe(33);
    expect(metrics.statusCounts.Interview).toBe(1);
    expect(metrics.statusCounts.Saved).toBe(1);
    expect(metrics.weeklyApplications).toHaveLength(6);
    expect(metrics.topProjectCombos[0].responses).toBe(1);
    expect(metrics.topProjectCombos[0].responseRatePct).toBe(50);
  });

  it("buckets overdue vs upcoming follow-ups and generates valid .ics reminder", () => {
    const apps: Application[] = [
      makeApp({ id: "overdue-1", followUpDate: "2026-12-07", status: "Applied" }),
      makeApp({ id: "upcoming-1", followUpDate: "2026-12-12", status: "Applied" }),
      makeApp({ id: "closed-1", followUpDate: "2026-12-05", status: "Rejected" }),
    ];

    const { overdue, upcoming } = getFollowUpBuckets(apps, "2026-12-09");
    expect(overdue.map((a) => a.id)).toEqual(["overdue-1"]);
    expect(upcoming.map((a) => a.id)).toEqual(["upcoming-1"]);
    expect(addDaysToIsoDate("2026-12-09", 3)).toBe("2026-12-12");

    const ics = buildFollowUpIcs(apps[0]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Follow up: Razorpay - Data Analyst Intern");
  });

  it("parses Web Share Target payload with embedded job URL and source detection", () => {
    const shared = parseSharedJobPayload({
      title: "Data Analyst Intern at Swiggy",
      text: "Check out this internship on Internshala: https://internshala.com/internship/detail/12345",
      url: "",
    });

    expect(shared.jdUrl).toBe("https://internshala.com/internship/detail/12345");
    expect(shared.source).toBe("Internshala");
    expect(shared.jdText).toContain("Data Analyst Intern at Swiggy");
  });
});
