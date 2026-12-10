import { describe, expect, it } from "vitest";
import {
  computeDefaultFollowUpDate,
  fallbackAnalyzeJd,
  findDuplicateApplication,
  normalizeProjectRankings,
} from "@/lib/ai/jd-analyzer";
import { ApplicationSchema, JdAnalysisOutputSchema } from "@/lib/schemas";
import { SEED_PROFILE, SEED_PROJECTS, SEED_SAMPLE_JDS } from "@/lib/seed-data";
import type { Application } from "@/types/models";

describe("Phase 2: JD Analysis, Project Matching & Tracker", () => {
  it("analyzes sample JD with fallback analyzer and ranks all projects", () => {
    const sample = SEED_SAMPLE_JDS[0];
    const raw = fallbackAnalyzeJd(sample.jdText, SEED_PROJECTS, SEED_PROFILE);
    const normalized = normalizeProjectRankings(raw, SEED_PROJECTS);

    const parsed = JdAnalysisOutputSchema.safeParse(normalized);
    expect(parsed.success).toBe(true);
    expect(normalized.projectRankings).toHaveLength(SEED_PROJECTS.length);
    expect(normalized.mustHaveSkills.length).toBeGreaterThan(0);
    // Razorpay JD mentions BigQuery / Snowflake / dbt as nice-to-have or skills
    expect(normalized.matchScore).toBeGreaterThan(40);
  });

  it("detects duplicate company + role case-insensitively", () => {
    const existing: Application[] = [
      {
        id: "app-1",
        company: "Razorpay",
        role: "Data Analyst Intern",
        jdText: "",
        jdUrl: "",
        location: "Bengaluru",
        source: "LinkedIn",
        status: "Applied",
        dateSaved: "2026-12-01",
        dateApplied: "2026-12-01",
        followUpDate: "2026-12-08",
        selectedProjectIds: ["proj-blast-furnace"],
        resumeVersionId: null,
        contactPerson: "",
        notes: "",
        stipendOrSalary: "",
        statusHistory: [],
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ];

    const dup = findDuplicateApplication(
      existing,
      "razorpay",
      "Data Analyst Intern"
    );
    expect(dup?.id).toBe("app-1");

    const nonDup = findDuplicateApplication(
      existing,
      "Flipkart",
      "ML Intern"
    );
    expect(nonDup).toBeUndefined();
  });

  it("computes default 7-day follow-up date and validates ApplicationSchema", () => {
    const followUp = computeDefaultFollowUpDate("2026-12-09T10:00:00.000Z");
    expect(followUp).toBe("2026-12-16");

    const appCheck = ApplicationSchema.safeParse({
      id: "app-test",
      company: "Flipkart",
      role: "Applied ML Intern",
      status: "Applied",
      dateSaved: "2026-12-09",
      dateApplied: "2026-12-09",
      followUpDate: followUp,
      createdAt: "2026-12-09T10:00:00.000Z",
      updatedAt: "2026-12-09T10:00:00.000Z",
    });
    expect(appCheck.success).toBe(true);
  });
});
