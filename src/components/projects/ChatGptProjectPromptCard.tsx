"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { ProjectImportModal } from "@/components/projects/ProjectImportModal";
import { buildChatGptProjectPrompt } from "@/lib/ai/jd-analyzer";
import type { Project, ResumeTemplateId } from "@/types/models";

interface ChatGptProjectPromptCardProps {
  company: string;
  role: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  keywords: string[];
  skillGaps: string[];
  topProjectScore: number;
  matchScore: number;
  existingProjects: Project[];
  templateId?: ResumeTemplateId;
  onProjectSaved: (project: Project) => Promise<void>;
}

export function ChatGptProjectPromptCard({
  company,
  role,
  mustHaveSkills,
  niceToHaveSkills,
  keywords,
  skillGaps,
  topProjectScore,
  matchScore,
  existingProjects,
  templateId = "template_1",
  onProjectSaved,
}: ChatGptProjectPromptCardProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [draftImportedProject, setDraftImportedProject] =
    useState<Project | null>(null);

  const isLowProjectFit =
    topProjectScore < 70 || matchScore < 70 || skillGaps.length > 0;

  const promptText = useMemo(
    () =>
      buildChatGptProjectPrompt({
        company,
        role,
        mustHaveSkills,
        niceToHaveSkills,
        keywords,
        skillGaps,
        existingProjectTitles: existingProjects.map((p) => p.title),
        templateId,
      }),
    [
      company,
      role,
      mustHaveSkills,
      niceToHaveSkills,
      keywords,
      skillGaps,
      existingProjects,
      templateId,
    ]
  );

  async function handleCopyPrompt() {
    await navigator.clipboard.writeText(promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  }

  return (
    <>
      <section className="space-y-3 rounded-2xl border border-brand-500/35 bg-white p-4 dark:border-brand-500/35 dark:bg-neutral-950">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">
              {isLowProjectFit
                ? `Low Project Fit (${topProjectScore}% top match) — Generate Relevant Projects with ChatGPT`
                : "Need More JD-Aligned Projects? Generate with ChatGPT"}
            </h2>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              Copies a tailored prompt with bullet word counts (18–26 words
              technical/impact, 12–16 short), action verbs, quantifiers, and
              exact labels so you can paste the result straight into AI Project
              Import.
            </p>
          </div>
          {!isLowProjectFit && (
            <button
              type="button"
              onClick={() => setPromptExpanded((v) => !v)}
              className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[11px] font-semibold dark:border-neutral-700"
            >
              {promptExpanded ? "Hide Prompt" : "Show Prompt"}
            </button>
          )}
        </div>

        {(isLowProjectFit || promptExpanded) && (
          <>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-neutral-200 bg-neutral-50 p-3 font-mono text-[11px] leading-relaxed text-neutral-700 dark:border-neutral-800 dark:bg-black dark:text-neutral-300">
              {promptText}
            </pre>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 text-xs font-semibold text-white hover:bg-brand-500"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied Prompt for ChatGPT!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy ChatGPT Prompt
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-500 hover:bg-brand-500/20 dark:text-brand-300"
              >
                <Sparkles className="h-4 w-4" />
                Paste ChatGPT Output (AI Import)
              </button>
            </div>
          </>
        )}
      </section>

      {importOpen && (
        <ProjectImportModal
          nextOrder={existingProjects.length}
          onParsed={(draft) => {
            setImportOpen(false);
            setDraftImportedProject(draft);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}

      {draftImportedProject && (
        <ProjectFormModal
          initialProject={draftImportedProject}
          nextOrder={existingProjects.length}
          onSave={async (project) => {
            await onProjectSaved(project);
            setDraftImportedProject(null);
          }}
          onClose={() => setDraftImportedProject(null)}
        />
      )}
    </>
  );
}
