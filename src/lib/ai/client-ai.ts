import { z } from "zod";
import {
  generateGeminiJsonWithFallback,
  type InlineFilePart,
} from "@/lib/ai/models";

export type { InlineFilePart };

const BASE_KEY = "applyeasy_gemini_api_key";
const BASE_MODEL_KEY = "applyeasy_gemini_model";
const BASE_GROQ_KEY = "applyeasy_groq_api_key";

let activeTenantUid: string | null = null;

export function setActiveGeminiTenant(uid: string | null): void {
  activeTenantUid = uid;
}

function readTenantStorage(
  baseKey: string,
  uid?: string | null,
  envFallback = ""
): string {
  const targetUid = uid ?? activeTenantUid;
  if (typeof window !== "undefined") {
    if (targetUid) {
      const scoped = localStorage.getItem(`${baseKey}_${targetUid}`)?.trim();
      if (scoped) return scoped;
    }
    const legacy = localStorage.getItem(baseKey)?.trim();
    if (legacy) return legacy;
  }
  return envFallback;
}

function writeTenantStorage(
  baseKey: string,
  value: string,
  uid?: string | null
): void {
  if (typeof window === "undefined") return;
  const targetUid = uid ?? activeTenantUid;
  const storageKey = targetUid ? `${baseKey}_${targetUid}` : baseKey;
  const clean = value.trim();
  if (clean) {
    localStorage.setItem(storageKey, clean);
  } else {
    localStorage.removeItem(storageKey);
  }
}

export function getClientGeminiKey(uid?: string | null): string {
  return readTenantStorage(
    BASE_KEY,
    uid,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim() ?? ""
  );
}

export function setClientGeminiKey(key: string, uid?: string | null): void {
  writeTenantStorage(BASE_KEY, key, uid);
}

export function getClientGeminiModel(uid?: string | null): string {
  return readTenantStorage(
    BASE_MODEL_KEY,
    uid,
    process.env.NEXT_PUBLIC_GEMINI_MODEL?.trim() ?? ""
  );
}

export function setClientGeminiModel(model: string, uid?: string | null): void {
  writeTenantStorage(BASE_MODEL_KEY, model, uid);
}

export function getClientGroqKey(uid?: string | null): string {
  return readTenantStorage(BASE_GROQ_KEY, uid, "");
}

export function setClientGroqKey(key: string, uid?: string | null): void {
  writeTenantStorage(BASE_GROQ_KEY, key, uid);
}

export function hasClientAiKey(uid?: string | null): boolean {
  return Boolean(getClientGeminiKey(uid) || getClientGroqKey(uid));
}

export async function runBrowserGeminiStructured<T extends z.ZodTypeAny>(options: {
  systemInstruction: string;
  prompt: string;
  schema: T;
  imageBase64?: string;
  imageMimeType?: string;
  fileParts?: InlineFilePart[];
  maxRetries?: number;
  uid?: string | null;
  onStatus?: (status: string) => void;
}): Promise<z.infer<T>> {
  const apiKey = getClientGeminiKey(options.uid);
  const groqApiKey = getClientGroqKey(options.uid);
  if (!apiKey && !groqApiKey) {
    throw new Error(
      "No AI API key configured. Enter your free Google AI Studio (or Groq) key in Profile or Onboarding."
    );
  }

  return generateGeminiJsonWithFallback({
    apiKey,
    groqApiKey,
    preferredModel: getClientGeminiModel(options.uid),
    systemInstruction: options.systemInstruction,
    prompt: options.prompt,
    schema: options.schema,
    maxRetries: options.maxRetries ?? 1,
    imageBase64: options.imageBase64,
    imageMimeType: options.imageMimeType,
    fileParts: options.fileParts,
    onStatus: options.onStatus,
  });
}
