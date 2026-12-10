import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import {
  buildExactOverleafLatex,
  type LatexTier,
} from "@/lib/resume/latex-template";
import { TailoredResumeContentSchema } from "@/lib/schemas";

const RequestSchema = z.object({
  resumeContent: TailoredResumeContentSchema,
  density: z.enum(["auto", "compact", "standard", "relaxed"]).default("auto"),
});

async function compileWithYtoTech(texSource: string): Promise<Uint8Array> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch("https://latex.ytotech.com/builds/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        compiler: "pdflatex",
        resources: [
          {
            main: true,
            content: texSource,
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(
        `LaTeX compile service returned ${res.status}: ${errText.slice(0, 300)}`
      );
    }

    const buf = new Uint8Array(await res.arrayBuffer());
    const header = new TextDecoder().decode(buf.slice(0, 5));
    if (header !== "%PDF-") {
      throw new Error("LaTeX compiler did not return a valid PDF.");
    }
    return buf;
  } finally {
    clearTimeout(timeout);
  }
}

async function compileTier(
  resumeContent: z.infer<typeof TailoredResumeContentSchema>,
  tier: LatexTier
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const texSource = buildExactOverleafLatex(resumeContent, { tier });
  const bytes = await compileWithYtoTech(texSource);
  const doc = await PDFDocument.load(bytes);
  return { bytes, pageCount: doc.getPageCount() };
}

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = RequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid resume payload" },
        { status: 400 }
      );
    }

    const { resumeContent, density } = parsed.data;

    let selectedTier: LatexTier =
      density === "compact"
        ? "compact"
        : density === "relaxed"
          ? "relaxed"
          : "standard";

    let result = await compileTier(resumeContent, selectedTier);

    if (density === "auto") {
      if (result.pageCount > 1) {
        // Step down gently from 9.5pt (fit95) to 9.0pt (compact)
        const fit95Res = await compileTier(resumeContent, "fit95");
        if (fit95Res.pageCount === 1) {
          result = fit95Res;
          selectedTier = "fit95";
        } else {
          selectedTier = "compact";
          result = await compileTier(resumeContent, "compact");
        }
      } else {
        // Fits on 1 page: try stepping up to relaxed, and if still 1 page, try spacious
        const relaxedRes = await compileTier(resumeContent, "relaxed");
        if (relaxedRes.pageCount === 1) {
          result = relaxedRes;
          selectedTier = "relaxed";

          const spaciousRes = await compileTier(resumeContent, "spacious");
          if (spaciousRes.pageCount === 1) {
            result = spaciousRes;
            selectedTier = "spacious";
          }
        }
      }
    }

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "X-Resume-Compiler": "pdflatex-overleaf-template",
        "X-Resume-Tier": selectedTier,
        "X-Resume-Pages": String(result.pageCount),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "LaTeX PDF compilation failed",
      },
      { status: 502 }
    );
  }
}
