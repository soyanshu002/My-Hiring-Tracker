import { z } from "zod";
import {
  generateGeminiJsonWithFallback,
  type InlineFilePart,
} from "@/lib/ai/models";

export type { InlineFilePart };

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export interface GenerateStructuredOptions<T extends z.ZodTypeAny> {
  systemInstruction: string;
  prompt: string;
  schema: T;
  maxRetries?: number;
  imageBase64?: string;
  imageMimeType?: string;
  fileParts?: InlineFilePart[];
}

export async function generateStructuredJson<T extends z.ZodTypeAny>({
  systemInstruction,
  prompt,
  schema,
  maxRetries = 2,
  imageBase64,
  imageMimeType,
  fileParts,
}: GenerateStructuredOptions<T>): Promise<z.infer<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to .env.local to use Gemini AI."
    );
  }

  return generateGeminiJsonWithFallback({
    apiKey,
    preferredModel: process.env.GEMINI_MODEL,
    systemInstruction,
    prompt,
    schema,
    maxRetries,
    imageBase64,
    imageMimeType,
    fileParts,
  });
}
