import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson, isGeminiConfigured } from "@/lib/ai/gemini";
import { fallbackParseRawProject } from "@/lib/ai/project-parser";
import { ProjectImportOutputSchema } from "@/lib/schemas";

const RequestSchema = z.object({
  rawText: z.string().min(15, "Please paste at least a short project description."),
  allowDemoFallback: z.boolean().optional().default(false),
});

const SYSTEM_INSTRUCTION = `You extract a student's raw project notes into a clean structured JSON object for a resume project bank.
STRICT GROUNDING RULES:
- Use ONLY facts, tools, numbers, dates, and URLs present in the user's pasted text.
- Never invent metrics, percentages, employers, or technologies that are not mentioned.
- Produce 3 distinct bullet styles in "bullets":
  1) "technical": 2-3 detailed implementation bullets highlighting tools, architecture, and methods used.
  2) "impact": 2-3 outcome-oriented bullets highlighting problem solved and factual results.
  3) "short": 2 concise 1-line bullets suitable for tight 1-page resumes.
Return valid JSON matching this shape:
{
  "title": string,
  "category": string,
  "summary": string (single sentence <= 140 chars),
  "problem": string,
  "myRole": string,
  "tools": string[],
  "duration": string,
  "results": string,
  "links": [{ "label": string, "url": string }],
  "bullets": {
    "technical": string[],
    "impact": string[],
    "short": string[]
  }
}`;

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsedReq = RequestSchema.safeParse(json);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { rawText, allowDemoFallback } = parsedReq.data;

    if (!isGeminiConfigured()) {
      if (allowDemoFallback) {
        const structured = fallbackParseRawProject(rawText);
        return NextResponse.json({
          project: structured,
          provider: "local-demo-fallback",
        });
      }
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is missing. Add your free Gemini API key to .env.local, or use the Local Demo Parser button to test without an API key.",
          code: "MISSING_GEMINI_KEY",
        },
        { status: 400 }
      );
    }

    const structured = await generateStructuredJson({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt: `Structure this raw project description into JSON:\n\n${rawText}`,
      schema: ProjectImportOutputSchema,
    });

    return NextResponse.json({
      project: structured,
      provider: "gemini",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to structure project description",
      },
      { status: 500 }
    );
  }
}
