import { PDFDocument } from "pdf-lib";
import { cachePdfBlob, getCachedPdfBlob } from "@/lib/offline/idb-cache";
import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import { fallbackTailorResume } from "@/lib/resume/generator";
import {
  buildExactOverleafLatex,
  type LatexTier,
} from "@/lib/resume/latex-template";
import {
  buildResumeFilename,
  exportResumeToPdfBytes,
} from "@/lib/resume/pdf-exporter";
import type {
  Application,
  Profile,
  Project,
  ResumeVersion,
  TailoredResumeContent,
} from "@/types/models";

export function triggerBlobDownload(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return url;
}

export async function compileLatexViaBrowserCors(
  resumeContent: TailoredResumeContent,
  density: "auto" | "compact" | "standard" | "relaxed" = "auto"
): Promise<{ blob: Blob; pageCount: number }> {
  const compileTier = async (tier: LatexTier) => {
    const tex = buildExactOverleafLatex(resumeContent, { tier });
    const res = await fetch("https://latex.ytotech.com/builds/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        compiler: "pdflatex",
        resources: [{ main: true, content: tex }],
      }),
    });
    if (!res.ok) throw new Error(`LaTeX compile error (${res.status})`);
    const buf = new Uint8Array(await res.arrayBuffer());
    const doc = await PDFDocument.load(buf);
    return { buf, pageCount: doc.getPageCount() };
  };

  const tier: LatexTier =
    density === "compact"
      ? "compact"
      : density === "relaxed"
        ? "relaxed"
        : "standard";
  let result = await compileTier(tier);

  if (density === "auto") {
    if (result.pageCount > 1) {
      const fit95 = await compileTier("fit95");
      result = fit95.pageCount === 1 ? fit95 : await compileTier("compact");
    } else {
      const relaxed = await compileTier("relaxed");
      if (relaxed.pageCount === 1) {
        result = relaxed;
        const spacious = await compileTier("spacious");
        if (spacious.pageCount === 1) {
          result = spacious;
        }
      }
    }
  }

  return {
    blob: new Blob([new Uint8Array(result.buf)], { type: "application/pdf" }),
    pageCount: result.pageCount,
  };
}

export async function compileAndCacheResumePdf(
  targetContent: TailoredResumeContent,
  applicationId: string,
  targetFilename: string,
  density: "auto" | "compact" | "standard" | "relaxed" = "auto"
): Promise<{
  blob: Blob;
  compiler: "overleaf-latex" | "offline-pdf-lib" | "offline-cache";
  pageCount?: string;
}> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const cached = await getCachedPdfBlob(targetFilename);
    if (cached) {
      return {
        blob: new Blob([new Uint8Array(cached.bytes)], {
          type: "application/pdf",
        }),
        compiler: "offline-cache",
      };
    }
  }

  // 1) Try Next.js local/server LaTeX route if present
  try {
    const res = await fetch("/api/resume/compile-latex", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resumeContent: targetContent,
        density,
      }),
    });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      await cachePdfBlob(targetFilename, applicationId, buf);
      return {
        blob: new Blob([buf], { type: "application/pdf" }),
        compiler: "overleaf-latex",
        pageCount: res.headers.get("X-Resume-Pages") ?? undefined,
      };
    }
  } catch {
    // Fall through to browser CORS or offline pdf-lib
  }

  // 2) Try direct browser CORS compilation (works on static Firebase Hosting)
  if (typeof navigator === "undefined" || navigator.onLine) {
    try {
      const corsRes = await compileLatexViaBrowserCors(targetContent, density);
      const buf = new Uint8Array(await corsRes.blob.arrayBuffer());
      await cachePdfBlob(targetFilename, applicationId, buf);
      return {
        blob: corsRes.blob,
        compiler: "overleaf-latex",
        pageCount: String(corsRes.pageCount),
      };
    } catch {
      // Fall through to offline pdf-lib
    }
  }

  // 3) Offline pdf-lib fallback
  const bytes = await exportResumeToPdfBytes(targetContent);
  await cachePdfBlob(targetFilename, applicationId, bytes);
  return {
    blob: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
    compiler: "offline-pdf-lib",
  };
}

/**
 * Downloads the exact saved PDF for an application: checks IndexedDB cache
 * first (covering both uploaded PDFs and previously exported PDFs), or
 * rebuilds from the saved TailoredResumeContent on any synced device.
 */
export async function downloadSavedResumeVersion(
  version: ResumeVersion,
  density: "auto" | "compact" | "standard" | "relaxed" = "auto"
): Promise<{ source: "cached" | "compiled"; filename: string }> {
  const cached = await getCachedPdfBlob(version.pdfFileName);
  if (cached) {
    const blob = new Blob([new Uint8Array(cached.bytes)], {
      type: "application/pdf",
    });
    const url = triggerBlobDownload(blob, version.pdfFileName);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { source: "cached", filename: version.pdfFileName };
  }

  if (version.pdfFilePath.startsWith("uploaded://")) {
    throw new Error(
      "This uploaded PDF is cached on the device where it was uploaded. Re-attach the PDF here or generate a tailored version from your Project Bank."
    );
  }

  const fitted = fitResumeToOnePage(version.generatedContent).fittedContent;
  const compiled = await compileAndCacheResumePdf(
    fitted,
    version.applicationId,
    version.pdfFileName,
    density
  );
  const url = triggerBlobDownload(compiled.blob, version.pdfFileName);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { source: "compiled", filename: version.pdfFileName };
}

/**
 * Builds a ResumeVersion record for an externally uploaded PDF and stores the
 * PDF binary in IndexedDB so the user always sees which file went to which company.
 */
export async function attachUploadedPdfToApplication(opts: {
  profile: Profile;
  projects: Project[];
  application: Application;
  fileName: string;
  bytes: Uint8Array;
  existingVersionId?: string | null;
}): Promise<ResumeVersion> {
  const selectedProjects = opts.projects.filter((p) =>
    opts.application.selectedProjectIds.includes(p.id)
  );
  const baseResume = fallbackTailorResume(
    opts.application.company,
    opts.application.role,
    {
      templateId: opts.profile.preferredTemplate ?? "template_1",
      profile: opts.profile,
      selectedProjects,
      chosenSkillGroups: opts.profile.skills,
      chosenCoursework: opts.profile.coursework,
      includeEducation: true,
      includeExperience: true,
      includeLeadership: true,
      includeAchievements: true,
      bulletStyle: "technical",
    }
  );

  const safePdfName =
    opts.fileName.trim() ||
    buildResumeFilename(
      opts.profile.name,
      opts.application.company,
      opts.application.role,
      "pdf"
    );

  await cachePdfBlob(safePdfName, opts.application.id, opts.bytes);

  return {
    id: opts.existingVersionId ?? `res-${Date.now()}`,
    applicationId: opts.application.id,
    generatedContent: baseResume.resumeContent,
    pdfFileName: safePdfName,
    pdfFilePath: `uploaded://${safePdfName}`,
    coverNoteEmail: "",
    coverNoteLinkedIn: "",
    createdAt: new Date().toISOString(),
  };
}
