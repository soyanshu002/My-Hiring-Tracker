import { NextResponse } from "next/server";
import { z } from "zod";

const RequestSchema = z.object({
  url: z.string().url("Please enter a valid http/https job URL."),
});

function htmlToReadableText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|br|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = RequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid URL" },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(parsed.data.url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
          Accept: "text/html,application/xhtml+xml,text/plain",
        },
      });

      if (!res.ok) {
        return NextResponse.json(
          {
            error: `Site returned HTTP ${res.status}. Many job boards block automated fetches — please paste the JD text or upload a screenshot instead.`,
          },
          { status: 422 }
        );
      }

      const html = await res.text();
      const text = htmlToReadableText(html);

      if (text.length < 120) {
        return NextResponse.json(
          {
            error:
              "Could not extract readable job text (the page may require login or JavaScript). Please paste the JD text or upload a screenshot.",
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        jdText: text.slice(0, 15000),
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to fetch URL (${err.message}). Paste the JD text or upload a screenshot instead.`
            : "Failed to fetch URL",
      },
      { status: 500 }
    );
  }
}
