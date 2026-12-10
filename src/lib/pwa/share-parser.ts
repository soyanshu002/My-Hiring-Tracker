import type { ApplicationSource } from "@/types/models";

export interface SharedJobPayload {
  title?: string;
  text?: string;
  url?: string;
}

export interface ParsedSharedJob {
  jdUrl: string;
  jdText: string;
  source: ApplicationSource;
  sharedTitle: string;
}

export function detectJobSource(
  url: string,
  text: string
): ApplicationSource {
  const hay = `${url} ${text}`.toLowerCase();
  if (hay.includes("linkedin.com")) return "LinkedIn";
  if (hay.includes("naukri.com")) return "Naukri";
  if (hay.includes("internshala.com")) return "Internshala";
  if (url.trim().length > 0) return "Company Site";
  return "Other";
}

export function parseSharedJobPayload(
  payload: SharedJobPayload
): ParsedSharedJob {
  const title = (payload.title ?? "").trim();
  const rawText = (payload.text ?? "").trim();
  let jdUrl = (payload.url ?? "").trim();

  // Many Android apps embed the URL inside "text" rather than "url"
  if (!jdUrl && rawText) {
    const urlMatch = rawText.match(/https?:\/\/[^\s]+/i);
    if (urlMatch) {
      jdUrl = urlMatch[0].replace(/[),.;]+$/, "");
    }
  }

  let cleanedText = rawText;
  if (jdUrl && cleanedText.includes(jdUrl)) {
    cleanedText = cleanedText.replace(jdUrl, "").trim();
  }

  const parts = [title, cleanedText].filter(Boolean);
  const jdText = parts.join("\n\n").trim();
  const source = detectJobSource(jdUrl, `${title} ${rawText}`);

  return {
    jdUrl,
    jdText,
    source,
    sharedTitle: title,
  };
}
