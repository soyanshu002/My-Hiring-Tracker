"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { ProjectImportModal } from "@/components/projects/ProjectImportModal";
import type { Project } from "@/types/models";

export default function ProjectsPage() {
  const { db, dataLoading, saveProject, deleteProject, moveProject } = useApp();
  const [search, setSearch] = useState("");
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const projects = useMemo(
    () => [...(db?.projects ?? [])].sort((a, b) => a.order - b.order),
    [db?.projects]
  );

  const allTools = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) {
      for (const t of p.tools) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tool]) => tool);
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesTool = !selectedTool || p.tools.includes(selectedTool);
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.tools.some((t) => t.toLowerCase().includes(q));
      return matchesTool && matchesQuery;
    });
  }, [projects, search, selectedTool]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Project Bank</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {projects.length} verified project{projects.length === 1 ? "" : "s"}{" "}
            ready for JD matching & resume tailoring
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-400 transition hover:bg-brand-500/20"
          >
            <Sparkles className="h-4 w-4" />
            AI Import
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setCreatingNew(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 text-xs font-semibold text-white transition hover:bg-brand-500"
          >
            <Plus className="h-4 w-4" />
            Add Project
          </button>
        </div>
      </div>

      {/* Search + tag filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title, summary, or tool..."
            className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950"
          />
        </div>

        {allTools.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedTool(null)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                selectedTool === null
                  ? "bg-brand-600 text-white"
                  : "border border-neutral-200 bg-white text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300"
              }`}
            >
              All
            </button>
            {allTools.map((tool) => (
              <button
                key={tool}
                type="button"
                onClick={() =>
                  setSelectedTool((prev) => (prev === tool ? null : tool))
                }
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  selectedTool === tool
                    ? "bg-brand-600 text-white"
                    : "border border-neutral-200 bg-white text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300"
                }`}
              >
                {tool}
              </button>
            ))}
          </div>
        )}
      </div>

      {dataLoading && projects.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-400 dark:border-neutral-800 dark:bg-neutral-950">
          Loading projects...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center dark:border-neutral-800">
          <p className="text-sm font-medium text-neutral-400">
            No projects match your filter.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((project) => {
            const globalIndex = projects.findIndex((p) => p.id === project.id);
            return (
              <article
                key={project.id}
                className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-neutral-900 px-2 py-0.5 text-[11px] font-semibold text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                        #{globalIndex + 1}
                      </span>
                      {project.category && (
                        <span className="text-[11px] font-medium text-brand-400">
                          {project.category}
                        </span>
                      )}
                      {project.duration && (
                        <span className="text-[11px] text-neutral-400">
                          · {project.duration}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-base font-bold leading-snug">
                      {project.title}
                    </h2>
                  </div>

                  {/* Reorder buttons */}
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={globalIndex === 0}
                      onClick={() => void moveProject(project.id, "up")}
                      aria-label="Move project up"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-800 text-neutral-400 hover:bg-neutral-900 disabled:opacity-30 dark:border-neutral-800 dark:hover:bg-neutral-800"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={globalIndex === projects.length - 1}
                      onClick={() => void moveProject(project.id, "down")}
                      aria-label="Move project down"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-800 text-neutral-400 hover:bg-neutral-900 disabled:opacity-30 dark:border-neutral-800 dark:hover:bg-neutral-800"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
                  {project.summary}
                </p>

                {project.results && (
                  <p className="mt-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    <strong className="font-semibold">Results:</strong>{" "}
                    {project.results}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {project.tools.map((tool) => (
                    <span
                      key={tool}
                      className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                    >
                      {tool}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-900 pt-3 dark:border-neutral-800">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
                    <span>
                      Bullets: T({project.bullets.technical.length}) · I(
                      {project.bullets.impact.length}) · S(
                      {project.bullets.short.length})
                    </span>
                    {project.links.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-brand-400 hover:underline"
                      >
                        {link.label}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProject(project);
                        setCreatingNew(true);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-neutral-800 px-3 text-xs font-semibold hover:bg-neutral-900 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {confirmDeleteId === project.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProject(project.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[38px] rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] rounded-xl border border-neutral-700 px-2.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(project.id)}
                        aria-label={`Delete ${project.title}`}
                        className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-neutral-800 text-rose-400 hover:bg-rose-500/10 dark:border-neutral-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {creatingNew && (
        <ProjectFormModal
          initialProject={editingProject}
          nextOrder={projects.length}
          onSave={saveProject}
          onClose={() => {
            setCreatingNew(false);
            setEditingProject(null);
          }}
        />
      )}

      {importOpen && (
        <ProjectImportModal
          nextOrder={projects.length}
          onParsed={(draft) => {
            setImportOpen(false);
            setEditingProject(draft);
            setCreatingNew(true);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
}
