import type {
  ResumeSectionKey,
  ResumeTemplateId,
  TailoredResumeContent,
} from "@/types/models";

export const DEFAULT_SECTION_ORDER_TEMPLATE_1: ResumeSectionKey[] = [
  "education",
  "experience",
  "projects",
  "leadership",
  "achievements",
  "skills",
];

export const DEFAULT_SECTION_ORDER_TEMPLATE_2: ResumeSectionKey[] = [
  "education",
  "coursework",
  "experience",
  "projects",
  "achievements",
  "skills",
  "leadership",
];

export function getDefaultSectionOrder(
  templateId: ResumeTemplateId
): ResumeSectionKey[] {
  return templateId === "template_2"
    ? [...DEFAULT_SECTION_ORDER_TEMPLATE_2]
    : [...DEFAULT_SECTION_ORDER_TEMPLATE_1];
}

/**
 * Normalizes and fills in missing resume section keys while preserving user order.
 * Template 1 keeps coursework inside Skills; Template 2 supports standalone Coursework.
 */
export function resolveSectionOrder(
  content: Pick<TailoredResumeContent, "templateId" | "sectionOrder">
): ResumeSectionKey[] {
  const defaults = getDefaultSectionOrder(content.templateId);
  const raw = content.sectionOrder;
  if (!raw || raw.length === 0) {
    return defaults;
  }

  const allowed = new Set<ResumeSectionKey>(defaults);
  const seen = new Set<ResumeSectionKey>();
  const resolved: ResumeSectionKey[] = [];

  for (const key of raw) {
    if (allowed.has(key) && !seen.has(key)) {
      seen.add(key);
      resolved.push(key);
    }
  }

  for (const key of defaults) {
    if (seen.has(key)) continue;
    if (key === "coursework" && content.templateId === "template_2") {
      const eduIdx = resolved.indexOf("education");
      if (eduIdx >= 0) {
        resolved.splice(eduIdx + 1, 0, "coursework");
        seen.add("coursework");
        continue;
      }
    }
    seen.add(key);
    resolved.push(key);
  }

  return resolved;
}

/**
 * Moves a section key either by +/-1 ("up" | "down") or to a target index.
 */
export function reorderSectionOrder(
  order: ResumeSectionKey[],
  key: ResumeSectionKey,
  target: "up" | "down" | number
): ResumeSectionKey[] {
  const currentIdx = order.indexOf(key);
  if (currentIdx < 0) return order;

  const targetIdx =
    target === "up"
      ? currentIdx - 1
      : target === "down"
        ? currentIdx + 1
        : target;

  if (targetIdx < 0 || targetIdx >= order.length || targetIdx === currentIdx) {
    return order;
  }

  const next = [...order];
  const [moved] = next.splice(currentIdx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function isSectionNonEmpty(
  content: TailoredResumeContent,
  key: ResumeSectionKey
): boolean {
  switch (key) {
    case "education":
      return content.education.length > 0;
    case "coursework":
      return (
        content.templateId === "template_2" &&
        content.relevantCoursework.length > 0
      );
    case "experience":
      return content.experience.length > 0;
    case "projects":
      return content.projects.length > 0;
    case "leadership":
      return content.leadership.length > 0;
    case "achievements":
      return (
        content.achievements.length > 0 || content.certifications.length > 0
      );
    case "skills":
      if (content.templateId === "template_2") {
        return content.skills.length > 0;
      }
      return (
        content.skills.length > 0 || content.relevantCoursework.length > 0
      );
  }
}
