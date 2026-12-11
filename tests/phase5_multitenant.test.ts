import { describe, expect, it } from "vitest";
import { buildChatGptProjectPrompt } from "@/lib/ai/jd-analyzer";
import { fallbackParseRawProject } from "@/lib/ai/project-parser";
import {
  buildProfileAndProjectsFromParsed,
  fallbackParseResumes,
  mergeProfileAndProjects,
} from "@/lib/ai/resume-parser";
import {
  orderProjectsWithSelectedFirst,
  reorderSelectedProjectIds,
} from "@/lib/projects/order";
import { attachUploadedPdfToApplication } from "@/lib/resume/client-pdf";
import {
  assembleTailoredResume,
  fallbackTailorResume,
} from "@/lib/resume/generator";
import { buildExactOverleafLatex } from "@/lib/resume/latex-template";
import { exportResumeToPdfBytes } from "@/lib/resume/pdf-exporter";
import {
  DEFAULT_GEMINI_MODEL,
  getGeminiModelCandidates,
  isGeminiFallbackableError,
  isGeminiModelNotFoundError,
} from "@/lib/ai/models";
import {
  ProfileSchema,
  ResumeParseOutputSchema,
  ResumeVersionSchema,
} from "@/lib/schemas";
import {
  createEmptyDatabase,
  SEED_PROFILE,
  SEED_PROJECTS,
} from "@/lib/seed-data";

describe("Multi-Tenancy, Multi-Resume Onboarding & Dual Templates", () => {
  it("creates an isolated empty tenant workspace before onboarding", () => {
    const empty = createEmptyDatabase("alex@college.edu", "Alex Rivera");
    expect(empty.profile.name).toBe("Alex Rivera");
    expect(empty.profile.email).toBe("alex@college.edu");
    expect(empty.profile.onboardingCompleted).toBe(false);
    expect(empty.projects).toHaveLength(0);
    expect(empty.applications).toHaveLength(0);
  });

  it("parses uploaded resume text into valid Profile + Project Bank", () => {
    const sampleText = `Alex Rivera
alex@college.edu | +91-9876543210 | https://github.com/alexrivera
Skills: Python, FastAPI, Docker, PostgreSQL, React
Built an automated expense classifier using FastAPI and PostgreSQL serving 1,200 student users.`;

    const parsed = fallbackParseResumes(sampleText, "Alex", "alex@college.edu");
    const check = ResumeParseOutputSchema.safeParse(parsed);
    expect(check.success).toBe(true);

    const built = buildProfileAndProjectsFromParsed(
      parsed,
      "alex@college.edu",
      "Alex Rivera",
      "template_2"
    );
    expect(built.profile.onboardingCompleted).toBe(true);
    expect(built.profile.preferredTemplate).toBe("template_2");
    expect(built.projects.length).toBeGreaterThan(0);
    expect(built.projects[0].bullets.technical.length).toBeGreaterThan(0);
  });

  it("generates authentic LaTeX and PDF bytes for both Template 1 and Template 2", async () => {
    const t2 = fallbackTailorResume("Razorpay", "ML Intern", {
      templateId: "template_2",
      profile: SEED_PROFILE,
      selectedProjects: SEED_PROJECTS.slice(1, 3),
      chosenSkillGroups: SEED_PROFILE.skills,
      chosenCoursework: SEED_PROFILE.coursework,
      includeEducation: true,
      includeExperience: true,
      includeLeadership: true,
      includeAchievements: true,
      bulletStyle: "technical",
    });

    const tex1 = buildExactOverleafLatex({
      ...t2.resumeContent,
      templateId: "template_1",
    });
    expect(tex1).toContain("\\definecolor{SectionBlue}");
    expect(tex1).toContain("\\Entry{");

    const tex2 = buildExactOverleafLatex(t2.resumeContent);
    expect(tex2).toContain("\\documentclass[letterpaper");
    expect(tex2).toContain("\\begin{multicols}{3}");
    expect(tex2).toContain("\\section{Achievements/Certifications}");
    expect(tex2).toContain("\\section{Technical Skills}");
    expect(tex2).toContain("\\section{Extracurricular Activities}");

    const pdf2Bytes = await exportResumeToPdfBytes(t2.resumeContent);
    expect(new TextDecoder().decode(pdf2Bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("defaults to gemini-3.5-flash-lite and detects 404/503/429 fallback errors", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    const candidates = getGeminiModelCandidates();
    expect(candidates[0]).toBe("gemini-3.5-flash-lite");
    expect(candidates.length).toBeGreaterThanOrEqual(4);

    expect(
      isGeminiModelNotFoundError(
        new Error(
          '{"error":{"code":404,"message":"This model models/gemini-2.5-flash is no longer available to new users.","status":"NOT_FOUND"}}'
        )
      )
    ).toBe(true);
    expect(
      isGeminiFallbackableError(
        new Error(
          '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
        )
      )
    ).toBe(true);
    expect(
      isGeminiFallbackableError(
        new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}')
      )
    ).toBe(true);
    expect(isGeminiFallbackableError(new Error("Invalid API key"))).toBe(false);
  });

  it("records an externally uploaded PDF as a schema-valid ResumeVersion per company", async () => {
    const version = await attachUploadedPdfToApplication({
      profile: SEED_PROFILE,
      projects: SEED_PROJECTS,
      application: {
        id: "app-test-1",
        company: "Razorpay",
        role: "Backend Intern",
        jdText: "",
        jdUrl: "",
        location: "Bengaluru",
        source: "LinkedIn",
        status: "Applied",
        dateSaved: "2026-12-10",
        dateApplied: "2026-12-10",
        followUpDate: "2026-12-17",
        selectedProjectIds: [SEED_PROJECTS[0].id],
        resumeVersionId: null,
        contactPerson: "",
        notes: "",
        stipendOrSalary: "",
        statusHistory: [],
        createdAt: "2026-12-10T00:00:00.000Z",
        updatedAt: "2026-12-10T00:00:00.000Z",
      },
      fileName: "Soyanshu_Razorpay_Backend.pdf",
      bytes: new Uint8Array([37, 80, 68, 70]),
    });

    expect(version.applicationId).toBe("app-test-1");
    expect(version.pdfFileName).toBe("Soyanshu_Razorpay_Backend.pdf");
    expect(version.pdfFilePath).toBe("uploaded://Soyanshu_Razorpay_Backend.pdf");
    expect(ResumeVersionSchema.safeParse(version).success).toBe(true);
  });

  it("merges new resume skills, projects, and experiences while skipping duplicates", () => {
    const existingProject = SEED_PROJECTS[0];
    const dupProject = { ...existingProject, id: "proj-dup" };
    const newProject = {
      ...SEED_PROJECTS[1],
      id: "proj-brand-new",
      title: "Distributed Cache Engine",
    };

    const incomingProfile = {
      ...SEED_PROFILE,
      skills: [
        {
          id: "sk-inc",
          category: "Languages",
          items: [
            SEED_PROFILE.skills[0].items[0], // existing skill -> should skip
            "Go",
            "Rust",
          ],
        },
      ],
      coursework: [SEED_PROFILE.coursework[0], "Distributed Systems"],
    };

    const merged = mergeProfileAndProjects(
      SEED_PROFILE,
      [existingProject],
      incomingProfile,
      [dupProject, newProject]
    );

    expect(merged.projects).toHaveLength(2);
    expect(merged.stats.addedProjects).toBe(1);
    expect(merged.stats.skippedDuplicateProjects).toBe(1);
    expect(merged.stats.addedSkills).toBe(2);
    expect(merged.stats.skippedSkills).toBeGreaterThanOrEqual(1);
    expect(merged.stats.addedCoursework).toBe(1);
  });

  it("generates a ChatGPT project prompt and parses its pasted output cleanly", () => {
    const prompt = buildChatGptProjectPrompt({
      company: "Swiggy",
      role: "Backend Intern",
      mustHaveSkills: ["Go", "Redis", "PostgreSQL"],
      niceToHaveSkills: ["Docker", "Kafka"],
      keywords: ["Microservices"],
      skillGaps: ["Redis", "Kafka"],
      existingProjectTitles: ["Expense Classifier"],
      templateId: "template_1",
    });

    expect(prompt).toContain("Swiggy");
    expect(prompt).toContain("Redis, Kafka");
    expect(prompt).toContain("18-26 words");
    expect(prompt).toContain("Technical Bullets:");

    const chatGptOutput = `Project Title: Real-Time Order Dispatch Queue
Category: Backend Systems
Summary: Built a high-throughput event-driven order routing service using Go, Redis, Kafka, and PostgreSQL.
Problem: Synchronous dispatch endpoints stalled under peak dinner order bursts.
My Role: Backend Engineer
Tools: Go, Redis, Kafka, PostgreSQL, Docker
Duration: 4 weeks
Results: Handled 2,400 events/sec at 18ms p95 latency
Links: https://github.com/student/dispatch-queue
Technical Bullets:
- Architected an asynchronous Kafka consumer pipeline in Go backed by Redis geospatial caching to route courier assignments in real time.
- Engineered idempotent PostgreSQL transactional outbox workers handling 2,400 events/sec with 18ms p95 latency under simulated load tests.
Impact Bullets:
- Reduced p95 dispatch API latency by 64% across 50,000 simulated concurrent orders during peak stress benchmarks.
Short Bullets:
- Engineered Go + Kafka + Redis dispatch queue processing 2,400 events/sec at 18ms p95 latency.`;

    const parsed = fallbackParseRawProject(chatGptOutput);
    expect(parsed.title).toBe("Real-Time Order Dispatch Queue");
    expect(parsed.tools).toContain("Redis");
    expect(parsed.tools).toContain("Kafka");
    expect(parsed.bullets.technical).toHaveLength(2);
    expect(parsed.bullets.impact).toHaveLength(1);
    expect(parsed.bullets.short).toHaveLength(1);
  });

  it("orders selected projects by exact selectedIds order and moves items cleanly", () => {
    const [p1, p2, p3] = SEED_PROJECTS;
    const selectedIds = [p3.id, p1.id];

    const initial = orderProjectsWithSelectedFirst(SEED_PROJECTS, selectedIds);
    expect(initial.selected.map((p) => p.id)).toEqual([p3.id, p1.id]);
    expect(initial.unselected.some((p) => p.id === p2.id)).toBe(true);

    const movedDown = reorderSelectedProjectIds(selectedIds, p3.id, "down");
    expect(movedDown).toEqual([p1.id, p3.id]);

    const draggedToTop = reorderSelectedProjectIds(
      [p1.id, p2.id, p3.id],
      p3.id,
      0
    );
    expect(draggedToTop).toEqual([p3.id, p1.id, p2.id]);
  });

  it("caps project toolsLine to 3-4 prioritized keywords and emits clean LaTeX wrapping", () => {
    const richProject = {
      ...SEED_PROJECTS[0],
      tools: [
        "Python",
        "FastAPI",
        "LangChain",
        "Docker",
        "PostgreSQL",
        "Redis",
        "Streamlit",
        "OpenCV",
        "NumPy",
      ],
    };

    const tailored = assembleTailoredResume({
      templateId: "template_1",
      profile: SEED_PROFILE,
      selectedProjects: [richProject],
      chosenSkillGroups: [
        { id: "sk-test", category: "Core", items: ["Docker", "Redis", "Go"] },
      ],
      chosenCoursework: SEED_PROFILE.coursework,
      includeEducation: true,
      includeExperience: true,
      includeLeadership: true,
      includeAchievements: true,
      bulletStyle: "technical",
    });

    const toolList = tailored.projects[0].toolsLine
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    expect(toolList.length).toBeLessThanOrEqual(4);
    expect(toolList).toContain("Docker");
    expect(toolList).toContain("Redis");

    const tex1 = buildExactOverleafLatex(tailored);
    expect(tex1).not.toContain("p{0.25\\textwidth}");
    expect(tex1).toContain("\\textbf{Core:} Docker, Redis");

    const tex2 = buildExactOverleafLatex({
      ...tailored,
      templateId: "template_2",
    });
    expect(tex2).toContain("\\begin{tabularx}{\\textwidth}[t]{@{}>{\\raggedright\\arraybackslash}X r@{}}");
    expect(tex2).toContain("\\begin{tabularx}{\\dimexpr\\linewidth-0.35in\\relax}[t]");
  });

  it("preserves flat experience bullets and merges new experience & projects from resume parse", () => {
    const parsedFromOfferResume = {
      name: "Soyanshu Sahoo",
      email: "invalid-partial-string",
      phone: "",
      location: "",
      linkedin: "",
      github: "",
      portfolio: "",
      education: [],
      experience: [
        {
          organization: "Razorpay",
          location: "Bengaluru",
          role: "Backend Engineering Intern",
          dateRange: "May 2026 - Jul 2026",
          bullets: [
            "Built idempotent webhook processor handling 1,500 req/s.",
            "Reduced p95 latency by 35% via Redis caching.",
          ],
          subProjects: [],
        },
      ],
      leadership: [],
      skills: [{ category: "Backend", items: ["Go", "Redis"] }],
      coursework: [],
      achievements: [],
      certifications: [],
      projects: [
        {
          title: "Payment Ledger Reconciler",
          category: "FinTech",
          summary: "Automated ledger reconciliation across settlement batches.",
          problem: "Manual CSV reconciliation failed on edge discrepancies.",
          myRole: "Developer",
          tools: ["Go", "PostgreSQL", "Docker"],
          duration: "2026",
          results: "Zero missed mismatches across 100k transactions",
          links: [],
          bullets: {
            technical: ["Built Go + Postgres batch reconciler."],
            impact: ["Processed 100k transactions with 0 mismatches."],
            short: ["Built Go batch reconciler for 100k txns."],
          },
        },
      ],
    };

    const built = buildProfileAndProjectsFromParsed(
      parsedFromOfferResume,
      "sahoo@example.com",
      "Soyanshu Sahoo",
      "template_2"
    );
    expect(built.profile.email).toBe("sahoo@example.com");
    expect(built.profile.experience).toHaveLength(1);
    expect(built.profile.experience[0].subProjects[0].bullets).toHaveLength(2);
    // Flat experience bullets must not duplicate role timeline into subProject.dateRange
    expect(built.profile.experience[0].subProjects[0].dateRange).toBe("");
    expect(built.profile.experience[0].subProjects[0].title).toBe("");
    expect(ProfileSchema.safeParse(built.profile).success).toBe(true);

    const merged = mergeProfileAndProjects(
      SEED_PROFILE,
      SEED_PROJECTS,
      built.profile,
      built.projects
    );
    expect(merged.stats.addedExperience).toBe(1);
    expect(merged.stats.addedProjects).toBe(1);
    expect(
      merged.profile.experience.some((e) => e.organization === "Razorpay")
    ).toBe(true);
    expect(
      merged.projects.some((p) => p.title === "Payment Ledger Reconciler")
    ).toBe(true);
  });
});
