"use client";

import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { Project, ProjectBullets, ProjectLink } from "@/types/models";

interface ProjectFormModalProps {
  initialProject?: Project | null;
  nextOrder: number;
  onSave: (project: Project) => Promise<void>;
  onClose: () => void;
}

type BulletVariant = keyof ProjectBullets;

const BULLET_TABS: Array<{ key: BulletVariant; label: string; hint: string }> = [
  {
    key: "technical",
    label: "Technical",
    hint: "Implementation details, architecture, algorithms, stack",
  },
  {
    key: "impact",
    label: "Impact",
    hint: "Outcomes, metrics, business/operational value delivered",
  },
  {
    key: "short",
    label: "Short",
    hint: "Concise 1-line bullets for tight one-page resume space",
  },
];

export function ProjectFormModal({
  initialProject,
  nextOrder,
  onSave,
  onClose,
}: ProjectFormModalProps) {
  const now = new Date().toISOString();

  const [title, setTitle] = useState(initialProject?.title ?? "");
  const [category, setCategory] = useState(initialProject?.category ?? "");
  const [summary, setSummary] = useState(initialProject?.summary ?? "");
  const [duration, setDuration] = useState(initialProject?.duration ?? "");
  const [myRole, setMyRole] = useState(initialProject?.myRole ?? "");
  const [problem, setProblem] = useState(initialProject?.problem ?? "");
  const [results, setResults] = useState(initialProject?.results ?? "");
  const [tools, setTools] = useState<string[]>(initialProject?.tools ?? []);
  const [toolInput, setToolInput] = useState("");
  const [links, setLinks] = useState<ProjectLink[]>(
    initialProject?.links ?? []
  );
  const [bullets, setBullets] = useState<ProjectBullets>({
    technical: initialProject?.bullets.technical ?? [""],
    impact: initialProject?.bullets.impact ?? [""],
    short: initialProject?.bullets.short ?? [""],
  });
  const [activeTab, setActiveTab] = useState<BulletVariant>("technical");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function addTool() {
    const parts = toolInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setTools((prev) => Array.from(new Set([...prev, ...parts])));
    setToolInput("");
  }

  function removeTool(tool: string) {
    setTools((prev) => prev.filter((t) => t !== tool));
  }

  function addLink() {
    setLinks((prev) => [...prev, { label: "GitHub", url: "" }]);
  }

  function updateLink(idx: number, field: "label" | "url", value: string) {
    setLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function removeLink(idx: number) {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateBullet(variant: BulletVariant, idx: number, value: string) {
    setBullets((prev) => ({
      ...prev,
      [variant]: prev[variant].map((b, i) => (i === idx ? value : b)),
    }));
  }

  function addBullet(variant: BulletVariant) {
    setBullets((prev) => ({
      ...prev,
      [variant]: [...prev[variant], ""],
    }));
  }

  function removeBullet(variant: BulletVariant, idx: number) {
    setBullets((prev) => ({
      ...prev,
      [variant]: prev[variant].filter((_, i) => i !== idx),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !summary.trim()) {
      setFormError("Project title and one-line summary are required.");
      return;
    }

    const cleanedBullets: ProjectBullets = {
      technical: bullets.technical.map((b) => b.trim()).filter(Boolean),
      impact: bullets.impact.map((b) => b.trim()).filter(Boolean),
      short: bullets.short.map((b) => b.trim()).filter(Boolean),
    };

    const project: Project = {
      id: initialProject?.id || `proj-${Date.now()}`,
      order: initialProject?.order ?? nextOrder,
      title: title.trim(),
      category: category.trim(),
      summary: summary.trim(),
      problem: problem.trim(),
      myRole: myRole.trim(),
      tools,
      duration: duration.trim(),
      results: results.trim(),
      links: links
        .map((l) => ({ label: l.label.trim() || "Link", url: l.url.trim() }))
        .filter((l) => l.url.length > 0),
      bullets: cleanedBullets,
      createdAt: initialProject?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSave(project);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save project"
      );
    } finally {
      setSaving(false);
    }
  }

  const currentTabMeta = BULLET_TABS.find((t) => t.key === activeTab)!;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl border border-neutral-800 bg-white dark:border-neutral-800 dark:bg-neutral-950 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3 dark:border-neutral-800">
          <h2 className="text-base font-bold">
            {initialProject?.id ? "Edit Project" : "New Project"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-900 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-4"
        >
          {formError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                Project Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Blast Furnace Erosion Analytics"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                Category / Tag
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Applied Data Analytics"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                Duration
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="July 2025 - May 2026"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              One-Line Summary *
            </label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Concise 1-line description of what you built and achieved"
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                My Role
              </label>
              <input
                type="text"
                value={myRole}
                onChange={(e) => setMyRole(e.target.value)}
                placeholder="Lead Developer / Research Intern"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                Results / Metrics
              </label>
              <input
                type="text"
                value={results}
                onChange={(e) => setResults(e.target.value)}
                placeholder="80% accuracy, 6M+ rows, 20% defect reduction"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Problem Statement
            </label>
            <textarea
              rows={2}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="What problem did this project solve?"
              className="w-full rounded-xl border border-neutral-300 bg-transparent p-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>

          {/* Tools / Tech tags */}
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Tools & Tech Stack
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={toolInput}
                onChange={(e) => setToolInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTool();
                  }
                }}
                placeholder="Python, SQL, Scikit-learn (comma separated)"
                className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
              <button
                type="button"
                onClick={addTool}
                className="min-h-[44px] rounded-xl bg-neutral-800 px-4 text-xs font-semibold text-neutral-800 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-900 dark:hover:bg-neutral-700"
              >
                Add
              </button>
            </div>
            {tools.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tools.map((tool) => (
                  <span
                    key={tool}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-400"
                  >
                    {tool}
                    <button
                      type="button"
                      onClick={() => removeTool(tool)}
                      aria-label={`Remove ${tool}`}
                      className="rounded-full p-0.5 hover:bg-emerald-500/20"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Links */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-neutral-400">
                Project Links
              </label>
              <button
                type="button"
                onClick={addLink}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-500 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Link
              </button>
            </div>
            <div className="space-y-2">
              {links.map((link, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) => updateLink(idx, "label", e.target.value)}
                    placeholder="GitHub"
                    className="min-h-[42px] w-28 rounded-xl border border-neutral-300 bg-transparent px-2.5 text-xs outline-none focus:border-brand-500 dark:border-neutral-700"
                  />
                  <input
                    type="url"
                    value={link.url}
                    onChange={(e) => updateLink(idx, "url", e.target.value)}
                    placeholder="https://..."
                    className="min-h-[42px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-xs outline-none focus:border-brand-500 dark:border-neutral-700"
                  />
                  <button
                    type="button"
                    onClick={() => removeLink(idx)}
                    aria-label="Remove link"
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-neutral-300 text-rose-400 hover:bg-rose-500/10 dark:border-neutral-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Bullet Versions */}
          <div className="rounded-xl border border-neutral-800 p-3 dark:border-neutral-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                Resume Bullet Versions
              </span>
            </div>

            <div className="mb-2 grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-900 p-1 dark:bg-neutral-800/80">
              {BULLET_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition ${
                    activeTab === tab.key
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-900"
                  }`}
                >
                  {tab.label} ({bullets[tab.key].filter((b) => b.trim()).length})
                </button>
              ))}
            </div>

            <p className="mb-2.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              {currentTabMeta.hint}
            </p>

            <div className="space-y-2">
              {bullets[activeTab].map((bullet, idx) => (
                <div key={idx} className="flex gap-2">
                  <textarea
                    rows={2}
                    value={bullet}
                    onChange={(e) =>
                      updateBullet(activeTab, idx, e.target.value)
                    }
                    placeholder={`Enter ${currentTabMeta.label.toLowerCase()} bullet...`}
                    className="flex-1 rounded-xl border border-neutral-300 bg-transparent p-2.5 text-xs outline-none focus:border-brand-500 dark:border-neutral-700"
                  />
                  <button
                    type="button"
                    onClick={() => removeBullet(activeTab, idx)}
                    aria-label="Remove bullet"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-300 text-rose-400 hover:bg-rose-500/10 dark:border-neutral-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => addBullet(activeTab)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 text-xs font-semibold text-brand-500 hover:bg-brand-500/10 dark:border-neutral-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add {currentTabMeta.label} Bullet
              </button>
            </div>
          </div>

          <div className="sticky bottom-0 flex gap-2 border-t border-neutral-800 bg-white pt-3 dark:border-neutral-800 dark:bg-neutral-950">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-neutral-300 px-4 text-sm font-semibold hover:bg-neutral-900 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] flex-1 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
