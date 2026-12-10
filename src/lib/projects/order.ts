import type { Project, ProjectRanking } from "@/types/models";

/**
 * Returns valid selected IDs preserving exact user order (deduplicated).
 */
export function normalizeSelectedProjectIds(
  projects: Project[],
  selectedIds: string[]
): string[] {
  const validSet = new Set(projects.map((p) => p.id));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of selectedIds) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Moves a project inside selectedIds either by +/-1 ("up" | "down") or to a
 * specific target index (used by hold-and-drag).
 */
export function reorderSelectedProjectIds(
  selectedIds: string[],
  projectId: string,
  target: "up" | "down" | number
): string[] {
  const currentIdx = selectedIds.indexOf(projectId);
  if (currentIdx < 0) return selectedIds;

  const targetIdx =
    target === "up"
      ? currentIdx - 1
      : target === "down"
        ? currentIdx + 1
        : target;

  if (
    targetIdx < 0 ||
    targetIdx >= selectedIds.length ||
    targetIdx === currentIdx
  ) {
    return selectedIds;
  }

  const next = [...selectedIds];
  const [moved] = next.splice(currentIdx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

/**
 * Orders projects with selected ones first in their exact selectedIds sequence,
 * followed by unselected ones sorted by JD ranking score (or project bank order).
 */
export function orderProjectsWithSelectedFirst(
  projects: Project[],
  selectedIds: string[],
  rankings?: ProjectRanking[]
): { selected: Project[]; unselected: Project[] } {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const cleanIds = normalizeSelectedProjectIds(projects, selectedIds);
  const selectedSet = new Set(cleanIds);

  const selected = cleanIds
    .map((id) => byId.get(id))
    .filter((p): p is Project => Boolean(p));

  const scoreById = new Map((rankings ?? []).map((r) => [r.projectId, r.score]));
  const unselected = projects
    .filter((p) => !selectedSet.has(p.id))
    .sort((a, b) => {
      const sa = scoreById.get(a.id);
      const sb = scoreById.get(b.id);
      if (sa !== undefined && sb !== undefined && sa !== sb) return sb - sa;
      return a.order - b.order;
    });

  return { selected, unselected };
}
