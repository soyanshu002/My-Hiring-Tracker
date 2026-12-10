import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const GEMINI_MODEL_OPTIONS = [
  { value: "", label: "Auto (Smart Fallback on 503/404)" },
  { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Default)" },
  { value: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
  { value: "gemini-3-flash-preview", label: "gemini-3-flash-preview" },
  { value: "gemini-2.0-flash", label: "gemini-2.0-flash" },
] as const;

const FALLBACK_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-2.0-flash",
];

export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

export interface InlineFilePart {
  data: string;
  mimeType: string;
}

/**
 * Returns deduplicated Gemini model names to try in order, starting with an
 * optional preferred model override.
 */
export function getGeminiModelCandidates(preferred?: string | null): string[] {
  const candidates = [
    preferred?.trim() || DEFAULT_GEMINI_MODEL,
    ...FALLBACK_GEMINI_MODELS,
  ].filter(Boolean);
  return Array.from(new Set(candidates));
}

/**
 * Detects 404 / NOT_FOUND / retired-model errors from the Gemini API.
 */
export function isGeminiModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? (err as { status?: unknown }).status
      : undefined;

  if (status === 404) return true;
  const lower = msg.toLowerCase();
  return (
    lower.includes("not_found") ||
    lower.includes('"code":404') ||
    lower.includes("no longer available") ||
    lower.includes("is not found for api version")
  );
}

/**
 * Detects transient capacity/rate/timeout errors (503 UNAVAILABLE, 429, timeout)
 * or retired-model errors where switching to another model pool can succeed.
 */
export function isGeminiFallbackableError(err: unknown): boolean {
  if (isGeminiModelNotFoundError(err)) return true;

  const msg = err instanceof Error ? err.message : String(err ?? "");
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? (err as { status?: unknown }).status
      : undefined;

  if (status === 503 || status === 429 || status === 500 || status === 408) {
    return true;
  }
  const lower = msg.toLowerCase();
  return (
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes('"code":503') ||
    lower.includes("resource_exhausted") ||
    lower.includes('"code":429') ||
    lower.includes("rate limit") ||
    lower.includes("try again later") ||
    lower.includes("timed out")
  );
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function formatCleanAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "AI error");
  if (isGeminiFallbackableError(err)) {
    return "Gemini servers are slow or busy right now (503/timeout across backup models). Tap Retry AI, add a free Groq backup key in Profile, or use the Offline Smart Fallback below.";
  }
  return raw;
}

async function runGroqStructured(opts: {
  groqApiKey: string;
  systemInstruction: string;
  prompt: string;
  schema: z.ZodTypeAny;
  maxRetries: number;
  onStatus?: (status: string) => void;
}): Promise<z.infer<z.ZodTypeAny>> {
  let lastError = "Unknown Groq validation failure";
  let currentPrompt = opts.prompt;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    opts.onStatus?.(`Running Groq backup (${DEFAULT_GROQ_MODEL})...`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    let res: Response;
    try {
      res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${opts.groqApiKey}`,
        },
        body: JSON.stringify({
          model: DEFAULT_GROQ_MODEL,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `${opts.systemInstruction}\nReturn ONLY valid JSON matching the requested shape.`,
            },
            { role: "user", content: currentPrompt },
          ],
        }),
      });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Groq API error (${res.status}): ${errBody.slice(0, 200)}`
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content ?? "";
    const cleaned = stripMarkdownFences(rawText);

    try {
      const parsedJson = JSON.parse(cleaned);
      const validated = opts.schema.safeParse(parsedJson);
      if (validated.success) return validated.data;
      lastError = validated.error.issues
        .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
        .join("; ");
    } catch (err) {
      lastError =
        err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON";
    }

    currentPrompt = `${opts.prompt}\n\nPrevious response was invalid (${lastError}). Return ONLY a valid JSON object matching the required schema.`;
  }

  throw new Error(`Groq failed schema validation after retries: ${lastError}`);
}

/**
 * Calls Gemini with strict per-model timeouts, automatic model rotation on
 * 404/503/429/timeout, schema validation, and optional free Groq backup.
 */
export async function generateGeminiJsonWithFallback<T extends z.ZodTypeAny>(opts: {
  apiKey?: string;
  groqApiKey?: string;
  preferredModel?: string | null;
  systemInstruction: string;
  prompt: string;
  schema: T;
  maxRetries?: number;
  imageBase64?: string;
  imageMimeType?: string;
  fileParts?: InlineFilePart[];
  onStatus?: (status: string) => void;
}): Promise<z.infer<T>> {
  const hasBinaryMedia = Boolean(
    (opts.fileParts && opts.fileParts.length > 0) ||
      (opts.imageBase64 && opts.imageMimeType)
  );
  const maxRetries = opts.maxRetries ?? 1;

  if (!opts.apiKey?.trim()) {
    if (opts.groqApiKey?.trim() && !hasBinaryMedia) {
      return runGroqStructured({
        groqApiKey: opts.groqApiKey.trim(),
        systemInstruction: opts.systemInstruction,
        prompt: opts.prompt,
        schema: opts.schema,
        maxRetries,
        onStatus: opts.onStatus,
      });
    }
    throw new Error(
      "No AI API key configured. Add a Gemini (or Groq) key in Onboarding/Profile."
    );
  }

  const ai = new GoogleGenAI({ apiKey: opts.apiKey.trim() });
  const candidates = getGeminiModelCandidates(opts.preferredModel);
  const perModelTimeoutMs = hasBinaryMedia ? 30000 : 15000;

  let activeModelIdx = 0;
  let lastError = "Unknown AI validation failure";
  let currentPrompt = opts.prompt;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const parts: Array<string | { inlineData: InlineFilePart }> = [];
    if (opts.fileParts && opts.fileParts.length > 0) {
      for (const fp of opts.fileParts) {
        parts.push({ inlineData: fp });
      }
    }
    if (opts.imageBase64 && opts.imageMimeType) {
      parts.push({
        inlineData: {
          data: opts.imageBase64,
          mimeType: opts.imageMimeType,
        },
      });
    }
    parts.push(currentPrompt);

    let responseText = "";
    let callError: unknown = null;

    while (activeModelIdx < candidates.length) {
      const model = candidates[activeModelIdx];
      opts.onStatus?.(
        activeModelIdx === 0
          ? `Analyzing with ${model}...`
          : `Previous model busy — trying ${model}...`
      );
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: parts.length === 1 ? currentPrompt : parts,
            config: {
              systemInstruction: opts.systemInstruction,
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
          perModelTimeoutMs,
          model
        );
        responseText = response.text ?? "";
        callError = null;
        break;
      } catch (err) {
        callError = err;
        if (isGeminiFallbackableError(err)) {
          if (activeModelIdx < candidates.length - 1) {
            activeModelIdx += 1;
            continue;
          }
          break;
        }
        throw err;
      }
    }

    if (callError) {
      if (opts.groqApiKey?.trim() && !hasBinaryMedia) {
        return runGroqStructured({
          groqApiKey: opts.groqApiKey.trim(),
          systemInstruction: opts.systemInstruction,
          prompt: opts.prompt,
          schema: opts.schema,
          maxRetries,
          onStatus: opts.onStatus,
        });
      }
      throw new Error(formatCleanAiError(callError));
    }

    const cleaned = stripMarkdownFences(responseText);
    try {
      const parsedJson = JSON.parse(cleaned);
      const validated = opts.schema.safeParse(parsedJson);
      if (validated.success) {
        return validated.data;
      }
      lastError = validated.error.issues
        .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
        .join("; ");
    } catch (err) {
      lastError =
        err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON";
    }

    opts.onStatus?.("Formatting response...");
    currentPrompt = `${opts.prompt}\n\nPrevious response was invalid (${lastError}). Return ONLY a valid JSON object matching the required schema.`;
  }

  throw new Error(`Gemini failed schema validation after retries: ${lastError}`);
}
