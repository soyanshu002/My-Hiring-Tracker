import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson, isGeminiConfigured } from "@/lib/ai/gemini";
import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import {
  assembleTailoredResume,
  buildBulletEmphasisInstruction,
  fallbackTailorResume,
} from "@/lib/resume/generator";
import {
  AiResumeTailorOutputSchema,
  BulletEmphasisSchema,
  ProfileSchema,
  ProjectSchema,
  ResumeSectionKeySchema,
  ResumeTemplateIdSchema,
  SkillGroupSchema,
} from "@/lib/schemas";

const RequestSchema = z.object({
  templateId: ResumeTemplateIdSchema.optional(),
  sectionOrder: z.array(ResumeSectionKeySchema).optional(),
  company: z.string().min(1),
  role: z.string().min(1),
  jdText: z.string().min(10),
  profile: ProfileSchema,
  selectedProjects: z.array(ProjectSchema).default([]),
  chosenSkillGroups: z.array(SkillGroupSchema),
  chosenCoursework: z.array(z.string()),
  includeEducation: z.boolean().optional().default(true),
  includeExperience: z.boolean().default(true),
  includeLeadership: z.boolean().default(true),
  includeAchievements: z.boolean().default(false),
  bulletStyle: BulletEmphasisSchema.default("auto"),
  allowDemoFallback: z.boolean().optional().default(false),
});

const SYSTEM_INSTRUCTION = `You tailor resume project bullets and a short cover note for a student applying to a job.

HARD FACTUALITY RULES (VIOLATION IS UNACCEPTABLE):
1. Use ONLY facts, numbers, tools, metrics, and claims explicitly present in the provided Project Bank and Profile.
2. NEVER invent metrics, percentages, tools, frameworks, employers, or dates.
3. Only include a JD keyword in a project bullet if that specific project's facts/tools truthfully support it.
4. Keep bullets crisp (1-2 lines each, 2-3 bullets per project) so the entire resume fits on 1 A4 page.
5. Also produce two short cover notes grounded strictly in the student's real profile and selected projects:
   - "coverNoteEmail": concise 2-paragraph email note
   - "coverNoteLinkedIn": <= 300 characters LinkedIn DM

Return STRICT JSON:
{
  "projects": [
    { "projectId": string, "bullets": string[] }
  ],
  "coverNoteEmail": string,
  "coverNoteLinkedIn": string
}`;

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsedReq = RequestSchema.safeParse(json);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message ?? "Invalid resume request" },
        { status: 400 }
      );
    }

    const req = parsedReq.data;
    const options = {
      templateId: req.templateId,
      sectionOrder: req.sectionOrder,
      profile: req.profile,
      selectedProjects: req.selectedProjects,
      chosenSkillGroups: req.chosenSkillGroups,
      chosenCoursework: req.chosenCoursework,
      includeEducation: req.includeEducation,
      includeExperience: req.includeExperience,
      includeLeadership: req.includeLeadership,
      includeAchievements: req.includeAchievements,
      bulletStyle: req.bulletStyle,
    };

    if (!isGeminiConfigured()) {
      if (req.allowDemoFallback) {
        const demo = fallbackTailorResume(req.company, req.role, options);
        const fitResult = fitResumeToOnePage(demo.resumeContent);
        return NextResponse.json({
          resumeContent: fitResult.fittedContent,
          fitResult,
          coverNoteEmail: demo.coverNoteEmail,
          coverNoteLinkedIn: demo.coverNoteLinkedIn,
          provider: "local-demo-fallback",
        });
      }
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is missing. Add your free Gemini API key to .env.local, or click 'Use Local Demo Generator' to assemble & export your tailored resume now.",
          code: "MISSING_GEMINI_KEY",
        },
        { status: 400 }
      );
    }

    const prompt = `Target Company: ${req.company}
Target Role: ${req.role}
Preferred Bullet Style: ${req.bulletStyle}
Length & Emphasis Requirement: ${buildBulletEmphasisInstruction(req.bulletStyle)}

JOB DESCRIPTION:
${req.jdText.slice(0, 6000)}

VERIFIED PROFILE SUMMARY:
Name: ${req.profile.name}
Education: ${req.profile.education.map((e) => `${e.institution} (${e.degree})`).join("; ")}
Chosen Technical Skills: ${req.chosenSkillGroups.map((g) => `${g.category}: ${g.items.join(", ")}`).join(" | ")}
Chosen Coursework: ${req.chosenCoursework.join(", ")}

VERIFIED SELECTED PROJECTS (use ONLY facts from each project):
${JSON.stringify(
  req.selectedProjects.map((p) => ({
    id: p.id,
    title: p.title,
    summary: p.summary,
    problem: p.problem,
    myRole: p.myRole,
    tools: p.tools,
    results: p.results,
    existingBullets: p.bullets,
  }))
)}`;

    const aiOutput = await generateStructuredJson({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt,
      schema: AiResumeTailorOutputSchema,
    });

    const assembled = assembleTailoredResume(options, aiOutput.projects);
    const fitResult = fitResumeToOnePage(assembled);

    return NextResponse.json({
      resumeContent: fitResult.fittedContent,
      fitResult,
      coverNoteEmail: aiOutput.coverNoteEmail,
      coverNoteLinkedIn: aiOutput.coverNoteLinkedIn,
      provider: "gemini",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate tailored resume",
      },
      { status: 500 }
    );
  }
}
