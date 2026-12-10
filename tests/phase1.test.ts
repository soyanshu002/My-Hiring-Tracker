import { describe, expect, it } from "vitest";
import {
  ProfileSchema,
  ProjectImportOutputSchema,
  ProjectSchema,
} from "@/lib/schemas";
import { SEED_PROFILE, SEED_PROJECTS, SEED_SAMPLE_JDS } from "@/lib/seed-data";
import { fallbackParseRawProject } from "@/lib/ai/project-parser";

describe("Phase 1: Schemas & Seed Data", () => {
  it("validates seeded Soyanshu profile against ProfileSchema", () => {
    const parsed = ProfileSchema.safeParse(SEED_PROFILE);
    expect(parsed.success).toBe(true);
    expect(SEED_PROFILE.name).toBe("Soyanshu Sahoo");
    expect(SEED_PROFILE.education.length).toBeGreaterThanOrEqual(3);
    expect(SEED_PROFILE.coursework.length).toBeGreaterThan(0);
  });

  it("validates all seeded projects against ProjectSchema with 3 bullet variants", () => {
    expect(SEED_PROJECTS.length).toBeGreaterThanOrEqual(3);
    for (const project of SEED_PROJECTS) {
      const parsed = ProjectSchema.safeParse(project);
      expect(parsed.success).toBe(true);
      expect(project.bullets.technical.length).toBeGreaterThan(0);
      expect(project.bullets.impact.length).toBeGreaterThan(0);
      expect(project.bullets.short.length).toBeGreaterThan(0);
    }
  });

  it("includes 2 sample JDs for immediate testing", () => {
    expect(SEED_SAMPLE_JDS.length).toBe(2);
    expect(SEED_SAMPLE_JDS[0].jdText.length).toBeGreaterThan(100);
  });

  it("parses raw project text into valid ProjectImportOutputSchema", () => {
    const raw = `Customer Churn Prediction Dashboard
Built a churn classifier using Python, Scikit-learn, and SQL on 25,000 telecom records.
Improved retention targeting accuracy by 14%.
Repo: https://github.com/soyanshu002/churn-model`;

    const parsed = fallbackParseRawProject(raw);
    const check = ProjectImportOutputSchema.safeParse(parsed);
    expect(check.success).toBe(true);
    expect(parsed.tools).toContain("Python");
    expect(parsed.tools).toContain("SQL");
    expect(parsed.links[0]?.url).toContain("github.com");
  });
});
