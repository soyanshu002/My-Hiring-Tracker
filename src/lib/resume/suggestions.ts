import type {
  JdAnalysis,
  Profile,
  Project,
  SkillGroup,
} from "@/types/models";

export interface SuggestedSkillItem {
  name: string;
  matchedToJd: boolean;
  selected: boolean;
}

export interface SuggestedSkillGroup {
  id: string;
  category: string;
  items: SuggestedSkillItem[];
}

export interface SuggestedCourseworkItem {
  name: string;
  matchedToJd: boolean;
  selected: boolean;
}

export interface PreGenerationSuggestions {
  skillGroups: SuggestedSkillGroup[];
  coursework: SuggestedCourseworkItem[];
}

function tokenizeJd(analysis: JdAnalysis | null, jdText: string): string {
  const parts = [
    jdText,
    ...(analysis?.mustHaveSkills ?? []),
    ...(analysis?.niceToHaveSkills ?? []),
    ...(analysis?.keywords ?? []),
  ];
  return parts.join(" ").toLowerCase();
}

function matchesJdText(term: string, jdBag: string): boolean {
  const clean = term.toLowerCase().replace(/\([^)]*\)/g, "").trim();
  if (!clean) return false;
  if (jdBag.includes(clean)) return true;
  const words = clean.split(/[\s/,&-]+/).filter((w) => w.length >= 3);
  return words.some((w) => jdBag.includes(w));
}

export function buildPreGenerationSuggestions(
  profile: Profile,
  selectedProjects: Project[],
  analysis: JdAnalysis | null,
  jdText: string
): PreGenerationSuggestions {
  const jdBag = tokenizeJd(analysis, jdText);

  const existingSkillLower = new Set(
    profile.skills.flatMap((g) => g.items.map((i) => i.toLowerCase()))
  );

  // Collect verified project tools not already listed in profile.skills
  const projectToolsExtra = Array.from(
    new Set(selectedProjects.flatMap((p) => p.tools))
  ).filter((t) => !existingSkillLower.has(t.toLowerCase()));

  const baseGroups: SkillGroup[] = profile.skills.map((g) => ({
    ...g,
    items: [...g.items],
  }));

  if (projectToolsExtra.length > 0) {
    baseGroups.push({
      id: "sk-project-tools",
      category: "From Selected Projects",
      items: projectToolsExtra,
    });
  }

  const skillGroups: SuggestedSkillGroup[] = baseGroups.map((group) => {
    const items: SuggestedSkillItem[] = group.items
      .map((name) => {
        const matched = matchesJdText(name, jdBag);
        return {
          name,
          matchedToJd: matched,
          selected: group.id !== "sk-project-tools" || matched,
        };
      })
      .sort((a, b) => Number(b.matchedToJd) - Number(a.matchedToJd));

    return {
      id: group.id,
      category: group.category,
      items,
    };
  });

  // Sort skill groups so groups with more JD matches appear first
  skillGroups.sort((a, b) => {
    const aMatches = a.items.filter((i) => i.matchedToJd).length;
    const bMatches = b.items.filter((i) => i.matchedToJd).length;
    return bMatches - aMatches;
  });

  const coursework: SuggestedCourseworkItem[] = profile.coursework
    .map((name) => {
      const matched = matchesJdText(name, jdBag);
      return {
        name,
        matchedToJd: matched,
        selected: matched || profile.coursework.length <= 7,
      };
    })
    .sort((a, b) => Number(b.matchedToJd) - Number(a.matchedToJd));

  return { skillGroups, coursework };
}
