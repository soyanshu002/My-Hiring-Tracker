import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson, isGeminiConfigured } from "@/lib/ai/gemini";
import {
  fallbackAnalyzeJd,
  normalizeProjectRankings,
} from "@/lib/ai/jd-analyzer";
import { JdAnalysisOutputSchema, ProfileSchema, ProjectSchema } from "@/lib/schemas";

const RequestSchema = z.object({
  jdText: z.string().optional().default(""),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
  projects: z.array(ProjectSchema).min(1, "Add at least 1 project before analyzing."),
  profile: ProfileSchema,
  allowDemoFallback: z.boolean().optional().default(false),
});

const SYSTEM_INSTRUCTION = `You are a career assistant analyzing a Job Description (JD) for a student applicant.
You are given the student's verified Profile (skills, coursework, experience) and Project Bank (each with an id, title, tools, summary, results, bullets).

Return STRICT JSON matching this schema:
{
  "extractedRole": string,
  "company": string,
  "location": string,
  "seniority": string,
  "mustHaveSkills": string[],
  "niceToHaveSkills": string[],
  "keywords": string[],
  "redFlags": string[],
  "matchScore": number (0-100),
  "matchExplanation": string (2-3 sentences),
  "skillGaps": string[] (JD skills NOT supported by ANY of the user's projects or profile skills),
  "projectRankings": [
    { "projectId": string, "score": number (0-100), "reason": string (concise 1-line reason) }
  ],
  "extractedJdText": string (if input was an image/screenshot, include the transcribed JD text; otherwise omit or echo)
}

CRITICAL RULES:
- Include EVERY project id from the provided Project Bank in "projectRankings", ordered from highest fit score to lowest.
- Only list a skill in "skillGaps" if NONE of the user's projects or profile skills/coursework truthfully support it.
- Flag any realistic red flags (e.g., unpaid role, bond/deposit, senior years required for an internship, overly vague scope) or return [] if none.`;

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsedReq = RequestSchema.safeParse(json);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message ?? "Invalid analysis request" },
        { status: 400 }
      );
    }

    const {
      jdText,
      imageBase64,
      imageMimeType,
      projects,
      profile,
      allowDemoFallback,
    } = parsedReq.data;

    const hasText = jdText.trim().length >= 30;
    const hasImage = Boolean(imageBase64 && imageMimeType);

    if (!hasText && !hasImage) {
      return NextResponse.json(
        { error: "Provide at least 30 characters of JD text or upload a JD screenshot." },
        { status: 400 }
      );
    }

    if (!isGeminiConfigured()) {
      if (allowDemoFallback && hasText) {
        const analysis = normalizeProjectRankings(
          fallbackAnalyzeJd(jdText, projects, profile),
          projects
        );
        return NextResponse.json({
          analysis,
          provider: "local-demo-fallback",
        });
      }
      return NextResponse.json(
        {
          error: hasImage
            ? "GEMINI_API_KEY is required for JD screenshot vision analysis. Add it to .env.local, or paste the JD text and use Local Demo Analyzer."
            : "GEMINI_API_KEY is missing. Add your free Gemini API key to .env.local, or use Local Demo Analyzer to test without an API key.",
          code: "MISSING_GEMINI_KEY",
        },
        { status: 400 }
      );
    }

    const compactProjects = projects.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      summary: p.summary,
      tools: p.tools,
      results: p.results,
      bullets: p.bullets.technical,
    }));

    const compactProfile = {
      skills: profile.skills,
      coursework: profile.coursework,
      education: profile.education,
      experience: profile.experience.map((e) => ({
        organization: e.organization,
        role: e.role,
        subProjects: e.subProjects.map((s) => s.title),
      })),
    };

    const prompt = hasImage
      ? `Analyze the attached Job Description screenshot against the student's Profile and Project Bank. Also transcribe the readable JD text into "extractedJdText".\n\nPROFILE:\n${JSON.stringify(compactProfile)}\n\nPROJECT BANK:\n${JSON.stringify(compactProjects)}`
      : `Analyze this Job Description against the student's Profile and Project Bank.\n\nJOB DESCRIPTION:\n${jdText}\n\nPROFILE:\n${JSON.stringify(compactProfile)}\n\nPROJECT BANK:\n${JSON.stringify(compactProjects)}`;

    const rawAnalysis = await generateStructuredJson({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt,
      schema: JdAnalysisOutputSchema,
      imageBase64,
      imageMimeType,
    });

    const normalized = normalizeProjectRankings(rawAnalysis, projects);

    return NextResponse.json({
      analysis: normalized,
      provider: "gemini",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to analyze job description",
      },
      { status: 500 }
    );
  }
}
