import {
  hasClientAiKey,
  runBrowserGeminiStructured,
} from "@/lib/ai/client-ai";
import {
  fallbackParseResumes,
  RESUME_PARSE_SYSTEM_INSTRUCTION,
} from "@/lib/ai/resume-parser";
import {
  ResumeParseOutputSchema,
  type ResumeParseOutput,
} from "@/lib/schemas";

export interface UploadedResumeFile {
  name: string;
  mimeType: string;
  size: number;
  base64?: string;
  textContent?: string;
  bytes: Uint8Array;
}

export class MissingClientAiKeyError extends Error {
  constructor() {
    super(
      "Please enter your Google Gemini (or free Groq) API key in Onboarding or Profile, or use the Offline Smart Parser."
    );
    this.name = "MissingClientAiKeyError";
  }
}

export async function readResumeFileForParsing(
  file: File
): Promise<UploadedResumeFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isText =
    file.type.startsWith("text/") || /\.(txt|tex|md)$/i.test(file.name);

  if (isText) {
    const textContent = new TextDecoder().decode(bytes);
    return {
      name: file.name,
      mimeType: "text/plain",
      size: file.size,
      textContent,
      bytes,
    };
  }

  // Convert ArrayBuffer to base64 cleanly without FileReader nesting
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  const base64 = typeof btoa === "function" ? btoa(binary) : "";

  return {
    name: file.name,
    mimeType: file.type || "application/pdf",
    size: file.size,
    base64,
    bytes,
  };
}

/**
 * Parses 1-3 uploaded resumes via Next.js backend (/api/ai/parse-resumes)
 * when available, or directly from the browser via Gemini/Groq on static
 * Firebase Hosting.
 */
export async function parseResumesClient(opts: {
  files: UploadedResumeFile[];
  pastedText?: string;
  uid?: string | null;
  fallbackName: string;
  fallbackEmail: string;
  allowDemoFallback?: boolean;
  onStatus?: (status: string) => void;
}): Promise<ResumeParseOutput> {
  const textParts: string[] = [];
  const binaryParts: Array<{ data: string; mimeType: string }> = [];

  for (const f of opts.files) {
    if (f.textContent?.trim()) {
      textParts.push(`--- RESUME: ${f.name} ---\n${f.textContent}`);
    } else if (f.base64) {
      binaryParts.push({ data: f.base64, mimeType: f.mimeType });
    }
  }
  if (opts.pastedText?.trim()) {
    textParts.push(`--- PASTED RESUME ---\n${opts.pastedText.trim()}`);
  }

  if (opts.allowDemoFallback) {
    const combined =
      textParts.join("\n\n") || opts.files.map((f) => f.name).join(" ");
    return fallbackParseResumes(combined, opts.fallbackName, opts.fallbackEmail);
  }

  const isStaticHost =
    typeof window !== "undefined" &&
    !["localhost", "127.0.0.1"].includes(window.location.hostname);
  let tryBrowserAi = isStaticHost;

  if (!isStaticHost) {
    opts.onStatus?.("Parsing resume via backend...");
    try {
      const res = await fetch("/api/ai/parse-resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: opts.files.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            base64: f.base64,
            textContent: f.textContent,
          })),
          pastedText: opts.pastedText ?? "",
          fallbackName: opts.fallbackName,
          fallbackEmail: opts.fallbackEmail,
          allowDemoFallback: false,
        }),
      });
      if (res.status !== 404 && res.status !== 405) {
        const data = (await res.json()) as {
          parsed?: ResumeParseOutput;
          error?: string;
          code?: string;
        };
        if (res.ok && data.parsed) {
          return data.parsed;
        }
        if (data.code === "MISSING_GEMINI_KEY") {
          tryBrowserAi = true;
        } else {
          throw new Error(data.error || "Resume parsing failed");
        }
      } else {
        tryBrowserAi = true;
      }
    } catch (err) {
      if (
        err instanceof Error &&
        !err.message.includes("Failed to fetch") &&
        !err.message.includes("Unexpected")
      ) {
        throw err;
      }
      tryBrowserAi = true;
    }
  }

  if (tryBrowserAi) {
    if (!hasClientAiKey(opts.uid)) {
      throw new MissingClientAiKeyError();
    }
    return runBrowserGeminiStructured({
      uid: opts.uid,
      systemInstruction: RESUME_PARSE_SYSTEM_INSTRUCTION,
      prompt: `Analyze and merge all ${opts.files.length || 1} uploaded resume(s) into a unified Profile and Project Bank.\n\n${textParts.join("\n\n")}`,
      schema: ResumeParseOutputSchema,
      fileParts: binaryParts,
      maxRetries: 1,
      onStatus: opts.onStatus,
    });
  }

  throw new Error("Could not parse uploaded resumes");
}
