import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson, isGeminiConfigured } from "@/lib/ai/gemini";
import {
  fallbackParseResumes,
  RESUME_PARSE_SYSTEM_INSTRUCTION,
} from "@/lib/ai/resume-parser";
import { ResumeParseOutputSchema } from "@/lib/schemas";

const FileInputSchema = z.object({
  name: z.string(),
  mimeType: z.string(),
  base64: z.string().optional(),
  textContent: z.string().optional(),
});

const RequestSchema = z.object({
  files: z.array(FileInputSchema).default([]),
  pastedText: z.string().optional().default(""),
  fallbackName: z.string().optional().default("Student"),
  fallbackEmail: z.string().optional().default(""),
  allowDemoFallback: z.boolean().optional().default(false),
});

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

    const { files, pastedText, fallbackName, fallbackEmail, allowDemoFallback } =
      parsedReq.data;

    if (files.length === 0 && pastedText.trim().length < 30) {
      return NextResponse.json(
        { error: "Upload 1 to 3 resumes or paste resume text." },
        { status: 400 }
      );
    }

    const textParts: string[] = [];
    const binaryFileParts: Array<{ data: string; mimeType: string }> = [];

    for (const file of files) {
      if (file.textContent?.trim()) {
        textParts.push(`--- RESUME FILE: ${file.name} ---\n${file.textContent}`);
      } else if (file.base64) {
        binaryFileParts.push({
          data: file.base64,
          mimeType: file.mimeType || "application/pdf",
        });
      }
    }
    if (pastedText.trim()) {
      textParts.push(`--- PASTED RESUME TEXT ---\n${pastedText.trim()}`);
    }

    if (!isGeminiConfigured()) {
      if (allowDemoFallback) {
        const combined = textParts.join("\n\n") || files.map((f) => f.name).join(" ");
        return NextResponse.json({
          parsed: fallbackParseResumes(combined, fallbackName, fallbackEmail),
          provider: "local-demo-fallback",
        });
      }
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is missing. Enter your Gemini API key or use Local Demo Parser.",
          code: "MISSING_GEMINI_KEY",
        },
        { status: 400 }
      );
    }

    const prompt = `Analyze and merge all ${files.length || 1} uploaded resume(s) into a single unified Profile and deduplicated Project Bank.\n\n${textParts.join("\n\n")}`;

    const parsed = await generateStructuredJson({
      systemInstruction: RESUME_PARSE_SYSTEM_INSTRUCTION,
      prompt,
      schema: ResumeParseOutputSchema,
      fileParts: binaryFileParts,
    });

    return NextResponse.json({
      parsed,
      provider: "gemini",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to parse resumes",
      },
      { status: 500 }
    );
  }
}
