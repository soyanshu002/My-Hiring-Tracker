import { describe, expect, it } from "vitest";
import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import { fallbackTailorResume } from "@/lib/resume/generator";
import {
  buildResumeFilename,
  exportResumeToPdfBytes,
  generateLatexSource,
} from "@/lib/resume/pdf-exporter";
import {
  reorderSectionOrder,
  resolveSectionOrder,
} from "@/lib/resume/sections";
import { buildPreGenerationSuggestions } from "@/lib/resume/suggestions";
import {
  ResumeVersionSchema,
  TailoredResumeContentSchema,
} from "@/lib/schemas";
import { SEED_PROFILE, SEED_PROJECTS, SEED_SAMPLE_JDS } from "@/lib/seed-data";

describe("Phase 3: Pre-Generation Suggestions, Fit Check & PDF Export", () => {
  it("builds JD-prioritized skill and coursework suggestions from verified profile/projects", () => {
    const jd = SEED_SAMPLE_JDS[0];
    const suggestions = buildPreGenerationSuggestions(
      SEED_PROFILE,
      SEED_PROJECTS.slice(0, 3),
      null,
      jd.jdText
    );

    expect(suggestions.skillGroups.length).toBeGreaterThan(0);
    expect(suggestions.coursework.length).toBe(SEED_PROFILE.coursework.length);
    const matchedSkills = suggestions.skillGroups
      .flatMap((g) => g.items)
      .filter((i) => i.matchedToJd);
    expect(matchedSkills.length).toBeGreaterThan(0);
  });

  it("enforces one-page fit check even on dense content and generates valid PDF bytes", async () => {
    const dense = fallbackTailorResume("Razorpay", "Data Analyst Intern", {
      profile: SEED_PROFILE,
      selectedProjects: SEED_PROJECTS, // all 4 projects + experience + leadership + achievements
      chosenSkillGroups: SEED_PROFILE.skills,
      chosenCoursework: SEED_PROFILE.coursework,
      includeExperience: true,
      includeLeadership: true,
      includeAchievements: true,
      bulletStyle: "technical",
    });

    const check = TailoredResumeContentSchema.safeParse(dense.resumeContent);
    expect(check.success).toBe(true);

    const fit = fitResumeToOnePage(dense.resumeContent);
    expect(fit.fits).toBe(true);

    const filename = buildResumeFilename(
      SEED_PROFILE.name,
      "Razorpay",
      "Data Analyst Intern",
      "pdf"
    );
    expect(filename).toBe("Soyanshu_Sahoo_Razorpay_Data_Analyst_Intern.pdf");

    const pdfBytes = await exportResumeToPdfBytes(fit.fittedContent);
    expect(pdfBytes.byteLength).toBeGreaterThan(1500);
    // Verify PDF header "%PDF-"
    const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(header).toBe("%PDF-");

    const tex = generateLatexSource(fit.fittedContent);
    expect(tex).toMatch(/\\documentclass\[a4paper,(9\.8|9\.5|9\.0|10\.2|10\.8)pt\]\{article\}/);
    expect(tex).toContain("\\usepackage{fontawesome5}");
    expect(tex).toContain("Soyanshu Sahoo");
  });

  it("exports valid PDF and validates ResumeVersion even when sections or projects are deleted", async () => {
    const minimal = fallbackTailorResume("Razorpay", "Data Analyst Intern", {
      profile: { ...SEED_PROFILE, linkedin: "soyanshusahoo" },
      selectedProjects: [],
      chosenSkillGroups: SEED_PROFILE.skills,
      chosenCoursework: [],
      includeEducation: true,
      includeExperience: false,
      includeLeadership: false,
      includeAchievements: false,
      bulletStyle: "short",
    });

    const versionCheck = ResumeVersionSchema.safeParse({
      id: "res-test",
      applicationId: "app-test",
      generatedContent: minimal.resumeContent,
      pdfFileName: "Soyanshu_Sahoo_Razorpay_Data_Analyst_Intern.pdf",
      createdAt: new Date().toISOString(),
    });
    expect(versionCheck.success).toBe(true);

    const bytes = await exportResumeToPdfBytes(minimal.resumeContent);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("reorders resume sections in LaTeX, PDF export, and preserves order across template adaptations", async () => {
    const base = fallbackTailorResume("Razorpay", "Data Analyst Intern", {
      templateId: "template_1",
      profile: SEED_PROFILE,
      selectedProjects: SEED_PROJECTS.slice(0, 2),
      chosenSkillGroups: SEED_PROFILE.skills,
      chosenCoursework: SEED_PROFILE.coursework,
      includeEducation: true,
      includeExperience: true,
      includeLeadership: true,
      includeAchievements: true,
      bulletStyle: "impact",
    }).resumeContent;

    const initialOrder = resolveSectionOrder(base);
    expect(initialOrder).toEqual([
      "education",
      "experience",
      "projects",
      "leadership",
      "achievements",
      "skills",
    ]);

    // Move projects up to the top (index 0) and skills right after projects (index 1)
    let customOrder = reorderSectionOrder(initialOrder, "projects", 0);
    customOrder = reorderSectionOrder(customOrder, "skills", 1);
    expect(customOrder[0]).toBe("projects");
    expect(customOrder[1]).toBe("skills");

    const reorderedT1 = { ...base, sectionOrder: customOrder };
    expect(TailoredResumeContentSchema.safeParse(reorderedT1).success).toBe(
      true
    );

    const tex1 = generateLatexSource(reorderedT1);
    const idxProj1 = tex1.indexOf("\\section{Projects}");
    const idxSkills1 = tex1.indexOf("\\section{Skills}");
    const idxEdu1 = tex1.indexOf("\\section{Education}");
    expect(idxProj1).toBeGreaterThan(-1);
    expect(idxSkills1).toBeGreaterThan(idxProj1);
    expect(idxEdu1).toBeGreaterThan(idxSkills1);

    // Switching to Template 2 with custom order adapts by inserting coursework after education
    const adaptedT2Order = resolveSectionOrder({
      templateId: "template_2",
      sectionOrder: customOrder,
    });
    expect(adaptedT2Order.indexOf("projects")).toBe(0);
    expect(adaptedT2Order.indexOf("coursework")).toBe(
      adaptedT2Order.indexOf("education") + 1
    );

    const reorderedT2 = {
      ...reorderedT1,
      templateId: "template_2" as const,
      sectionOrder: adaptedT2Order,
    };
    const tex2 = generateLatexSource(reorderedT2);
    expect(tex2.indexOf("\\section{Projects}")).toBeLessThan(
      tex2.indexOf("\\section{Technical Skills}")
    );
    expect(tex2.indexOf("\\section{Education}")).toBeLessThan(
      tex2.indexOf("\\section{Relevant Coursework}")
    );

    const pdfBytes = await exportResumeToPdfBytes(reorderedT2);
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe("%PDF-");
  });
});
