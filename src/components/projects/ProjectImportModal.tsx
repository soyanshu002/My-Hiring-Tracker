"use client";

import React, { useState } from "react";
import { Loader2, Sparkles, Wand2, X } from "lucide-react";
import {
  hasClientAiKey,
  runBrowserGeminiStructured,
} from "@/lib/ai/client-ai";
import { fallbackParseRawProject } from "@/lib/ai/project-parser";
import {
  ProjectImportOutputSchema,
  type ProjectImportOutput,
} from "@/lib/schemas";
import type { Project } from "@/types/models";

interface ProjectImportModalProps {
  nextOrder: number;
  onParsed: (draftProject: Project) => void;
  onClose: () => void;
}

export function ProjectImportModal({
  nextOrder,
  onParsed,
  onClose,
}: ProjectImportModalProps) {
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);

  async function runImport(allowDemoFallback = false) {
    setError(null);
    setMissingKey(false);
    setLoading(true);

    try {
      let parsedOutput: ProjectImportOutput | undefined;

      if (allowDemoFallback) {
        parsedOutput = fallbackParseRawProject(rawText);
      } else {
        let serverMissingKey = false;
        try {
          const res = await fetch("/api/ai/import-project", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rawText, allowDemoFallback: false }),
          });
          if (res.status !== 404 && res.status !== 405) {
            const data = (await res.json()) as {
              project?: ProjectImportOutput;
              error?: string;
              code?: string;
            };
            if (res.ok && data.project) {
              parsedOutput = data.project;
            } else if (data.code === "MISSING_GEMINI_KEY") {
              serverMissingKey = true;
            } else {
              throw new Error(data.error || "Failed to structure project");
            }
          } else {
            serverMissingKey = true;
          }
        } catch (err) {
          if (
            err instanceof Error &&
            !err.message.includes("Failed to fetch") &&
            !err.message.includes("Unexpected")
          ) {
            throw err;
          }
          serverMissingKey = true;
        }

        if (!parsedOutput && serverMissingKey) {
          if (!hasClientAiKey()) {
            setMissingKey(true);
            throw new Error(
              "No AI API key configured. Add your free Gemini or Groq key in Profile, or use Offline Parser below."
            );
          }
          parsedOutput = await runBrowserGeminiStructured({
            systemInstruction:
              "Extract a student's raw project notes into structured JSON using ONLY facts present in the text. Return { title, category, summary, problem, myRole, tools, duration, results, links, bullets: { technical, impact, short } }.",
            prompt: `Structure this raw project description into JSON:\n\n${rawText}`,
            schema: ProjectImportOutputSchema,
          });
        }
      }

      if (!parsedOutput) {
        throw new Error("Failed to structure project");
      }

      const now = new Date().toISOString();
      const draft: Project = {
        id: "",
        order: nextOrder,
        title: parsedOutput.title,
        category: parsedOutput.category,
        summary: parsedOutput.summary,
        problem: parsedOutput.problem,
        myRole: parsedOutput.myRole,
        tools: parsedOutput.tools,
        duration: parsedOutput.duration,
        results: parsedOutput.results,
        links: parsedOutput.links,
        bullets: parsedOutput.bullets,
        createdAt: now,
        updatedAt: now,
      };
      onParsed(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-xl rounded-t-2xl border border-neutral-800 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-500" />
            <h2 className="text-base font-bold">AI Project Import</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-900 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
          Paste raw project notes, GitHub README text, or rough bullet points.
          Gemini AI will structure them into your Project Bank fields for you to
          review before saving.
        </p>

        <textarea
          rows={7}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Example: Built a Supply Chain Inventory Optimization dashboard using Python, SQL, and PowerBI during May-July 2025. Analyzed 50k SKU records, reduced stockouts by 18%, repo: https://github.com/..."
          className="w-full rounded-xl border border-neutral-300 bg-transparent p-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
        />

        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void runImport(true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Use Offline Smart Parser (Instant)
            </button>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl border border-neutral-300 px-4 text-sm font-semibold hover:bg-neutral-900 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || rawText.trim().length < 15}
            onClick={() => void runImport(false)}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Structuring...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Structure & Review
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
