import type { JdAnalysis, TailoredResumeContent } from "@/types/models";

// A4 dimensions in PDF points (72 dpi): 595.28 x 841.89
export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
// 1.2cm margins from Resume_Template.txt (~34pt)
export const PAGE_MARGIN_X_PT = 34;
export const PAGE_MARGIN_TOP_PT = 28;
export const PAGE_MARGIN_BOTTOM_PT = 26;
export const PRINTABLE_HEIGHT_PT =
  A4_HEIGHT_PT - PAGE_MARGIN_TOP_PT - PAGE_MARGIN_BOTTOM_PT; // ~787.89pt
export const CONTENT_WIDTH_PT = A4_WIDTH_PT - PAGE_MARGIN_X_PT * 2; // ~527.28pt

export interface FitCheckResult {
  fittedContent: TailoredResumeContent;
  fits: boolean;
  estimatedHeightPt: number;
  maxHeightPt: number;
  fillPercent: number;
  overflowPt: number;
}

export type TrimSuggestionSection =
  | "projects"
  | "skills"
  | "achievements"
  | "leadership"
  | "experience";

export interface TrimSuggestion {
  id: string;
  section: TrimSuggestionSection;
  sectionTitle: string;
  label: string;
  detail?: string;
  reason: string;
  estimatedSavePt: number;
  relevanceScore: number;
}

function estimateWrappedLines(text: string, charsPerLine: number): number {
  if (!text.trim()) return 0;
  return Math.max(1, Math.ceil(text.trim().length / Math.max(24, charsPerLine)));
}

export function estimateResumeHeightPt(
  content: TailoredResumeContent
): number {
  const fontScale = content.fitMeta.fontScale || 1;
  const spacingScale = content.fitMeta.spacingScale || 1;

  // Calibrated to 9.8pt TimesRoman / Latin Modern proportions in Sample_Resume.pdf
  const baseFont = 9.8 * fontScale;
  const lineH = baseFont * 1.22; // ~11.96pt matching Overleaf spacing
  const charsPerFullLine = Math.floor(114 / fontScale);
  const charsPerBulletLine = Math.floor(106 / fontScale);
  const sectionHeaderH = 20 * spacingScale;

  let h = 0;

  // Header (Name + Contact line)
  h += 16 * fontScale + 12 * fontScale + 6 * spacingScale;

  // Education
  if (content.education.length > 0) {
    h += sectionHeaderH;
    h += content.education.length * (lineH * 2 + 2 * spacingScale);
  }

  // Professional Experience
  if (content.experience.length > 0) {
    h += sectionHeaderH;
    for (const exp of content.experience) {
      h += lineH * 2 + 3 * spacingScale;
      for (const sub of exp.subProjects) {
        h += lineH * 2 + 2 * spacingScale;
        for (const bullet of sub.bullets) {
          h +=
            estimateWrappedLines(bullet, charsPerBulletLine) * lineH +
            1.8 * spacingScale;
        }
        h += 2 * spacingScale;
      }
    }
  }

  // Projects
  if (content.projects.length > 0) {
    h += sectionHeaderH;
    for (const proj of content.projects) {
      h +=
        lineH +
        estimateWrappedLines(proj.toolsLine, charsPerFullLine) * (lineH * 0.92) +
        2 * spacingScale;
      for (const bullet of proj.bullets) {
        h +=
          estimateWrappedLines(bullet, charsPerBulletLine) * lineH +
          1.8 * spacingScale;
      }
      h += 3 * spacingScale;
    }
  }

  // Leadership
  if (content.leadership.length > 0) {
    h += sectionHeaderH;
    for (const lead of content.leadership) {
      h += lineH * 2 + 1.5 * spacingScale;
      for (const bullet of lead.bullets) {
        h +=
          estimateWrappedLines(bullet, charsPerBulletLine) * lineH +
          1.8 * spacingScale;
      }
      h += 1.5 * spacingScale;
    }
  }

  // Achievements & Certifications
  if (content.achievements.length > 0 || content.certifications.length > 0) {
    h += sectionHeaderH;
    for (const ach of content.achievements) {
      h +=
        estimateWrappedLines(
          `${ach.label} ${ach.description}`,
          charsPerFullLine
        ) *
          lineH +
        1.5 * spacingScale;
    }
    for (const cert of content.certifications) {
      h +=
        estimateWrappedLines(`${cert.name} ${cert.issuer}`, charsPerFullLine) *
          lineH +
        1.5 * spacingScale;
    }
  }

  // Skills & Coursework
  const nonEmptyGroups = content.skills.filter((g) => g.items.length > 0);
  if (nonEmptyGroups.length > 0 || content.relevantCoursework.length > 0) {
    h += sectionHeaderH;
    for (const group of nonEmptyGroups) {
      const valueChars = Math.max(45, charsPerFullLine - group.category.length - 4);
      h +=
        estimateWrappedLines(group.items.join(", "), valueChars) * lineH +
        1.8 * spacingScale;
    }
    if (content.relevantCoursework.length > 0) {
      if (content.templateId === "template_2") {
        // 3-column Relevant Coursework section
        h +=
          sectionHeaderH +
          Math.ceil(content.relevantCoursework.length / 3) * lineH;
      } else {
        const valueChars = Math.max(45, charsPerFullLine - 24);
        h +=
          estimateWrappedLines(
            content.relevantCoursework.join(", "),
            valueChars
          ) *
            lineH +
          1.8 * spacingScale;
      }
    }
  }

  return Math.round(h);
}

/**
 * Checks 1-page A4 fit using typography & spacing scaling ONLY.
 * Never silently drops bullets, projects, or sections; instead callers flag
 * overflow and let the user choose what to trim.
 */
export function fitResumeToOnePage(
  input: TailoredResumeContent
): FitCheckResult {
  const working: TailoredResumeContent = JSON.parse(
    JSON.stringify(input)
  ) as TailoredResumeContent;
  working.fitMeta.droppedBullets = [];

  // Respect user's explicit relaxed/standard scale if it fits, otherwise try presets
  const presets: Array<{ fontScale: number; spacingScale: number }> = [
    { fontScale: 1.0, spacingScale: 1.0 },
    { fontScale: 0.97, spacingScale: 0.92 },
    { fontScale: 0.94, spacingScale: 0.85 },
    { fontScale: 0.9, spacingScale: 0.78 },
  ];

  for (const preset of presets) {
    working.fitMeta.fontScale = preset.fontScale;
    working.fitMeta.spacingScale = preset.spacingScale;
    const h = estimateResumeHeightPt(working);
    if (h <= PRINTABLE_HEIGHT_PT) {
      // If content is slightly sparse (< 88% of page), gently relax spacing to eliminate bottom negative space
      if (preset.fontScale === 1.0 && h < PRINTABLE_HEIGHT_PT * 0.88) {
        working.fitMeta.spacingScale = 1.15;
        const relaxedH = estimateResumeHeightPt(working);
        if (relaxedH <= PRINTABLE_HEIGHT_PT) {
          return {
            fittedContent: working,
            fits: true,
            estimatedHeightPt: relaxedH,
            maxHeightPt: Math.round(PRINTABLE_HEIGHT_PT),
            fillPercent: Math.min(
              100,
              Math.round((relaxedH / PRINTABLE_HEIGHT_PT) * 100)
            ),
            overflowPt: 0,
          };
        }
        working.fitMeta.spacingScale = 1.0;
      }
      return {
        fittedContent: working,
        fits: true,
        estimatedHeightPt: h,
        maxHeightPt: Math.round(PRINTABLE_HEIGHT_PT),
        fillPercent: Math.min(100, Math.round((h / PRINTABLE_HEIGHT_PT) * 100)),
        overflowPt: 0,
      };
    }
  }

  const finalH = estimateResumeHeightPt(working);
  return {
    fittedContent: working,
    fits: finalH <= PRINTABLE_HEIGHT_PT,
    estimatedHeightPt: finalH,
    maxHeightPt: Math.round(PRINTABLE_HEIGHT_PT),
    fillPercent: Math.round((finalH / PRINTABLE_HEIGHT_PT) * 100),
    overflowPt: Math.max(0, Math.round(finalH - PRINTABLE_HEIGHT_PT)),
  };
}

function extractJdTerms(analysis?: JdAnalysis | null, jdText = ""): string[] {
  const phrases = [
    ...(analysis?.mustHaveSkills ?? []),
    ...(analysis?.niceToHaveSkills ?? []),
    ...(analysis?.keywords ?? []),
    analysis?.extractedRole ?? "",
  ]
    .map((s) => s.toLowerCase().trim())
    .filter((s) => s.length >= 2);

  const tokens = jdText
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);

  return Array.from(new Set([...phrases, ...tokens]));
}

function countJdTermMatches(text: string, jdTerms: string[]): number {
  if (jdTerms.length === 0) return 0;
  const hay = text.toLowerCase();
  let matches = 0;
  for (const term of jdTerms) {
    if (hay.includes(term)) {
      matches += 1;
    }
  }
  return matches;
}

/**
 * Applies a user-selected list of trim drop IDs to TailoredResumeContent cleanly
 * without losing unrelated edits, then re-evaluates 1-page scaling.
 */
export function applySelectedTrimDrops(
  content: TailoredResumeContent,
  dropIds: string[]
): TailoredResumeContent {
  const working: TailoredResumeContent = JSON.parse(
    JSON.stringify(content)
  ) as TailoredResumeContent;
  working.fitMeta.droppedBullets = [];

  const projBulletDrops = new Map<string, number[]>();
  const leadBulletDrops = new Map<string, number[]>();
  const expBulletDrops = new Map<string, number[]>();

  for (const id of dropIds) {
    if (id.startsWith("proj:")) {
      const projectId = id.slice(5);
      working.projects = working.projects.filter(
        (p) => p.projectId !== projectId
      );
    } else if (id.startsWith("proj-bullet:")) {
      const rest = id.slice("proj-bullet:".length);
      const lastColon = rest.lastIndexOf(":");
      if (lastColon > 0) {
        const projectId = rest.slice(0, lastColon);
        const bIdx = Number(rest.slice(lastColon + 1));
        if (!Number.isNaN(bIdx)) {
          projBulletDrops.set(projectId, [
            ...(projBulletDrops.get(projectId) ?? []),
            bIdx,
          ]);
        }
      }
    } else if (id.startsWith("skill-group:")) {
      const groupId = id.slice("skill-group:".length);
      working.skills = working.skills.filter((g) => g.id !== groupId);
    } else if (id.startsWith("skill-item:")) {
      const rest = id.slice("skill-item:".length);
      const sep = rest.indexOf(":::");
      if (sep > 0) {
        const groupId = rest.slice(0, sep);
        const item = rest.slice(sep + 3);
        working.skills = working.skills
          .map((g) =>
            g.id === groupId
              ? { ...g, items: g.items.filter((i) => i !== item) }
              : g
          )
          .filter((g) => g.items.length > 0);
      }
    } else if (id.startsWith("coursework:")) {
      const course = id.slice("coursework:".length);
      working.relevantCoursework = working.relevantCoursework.filter(
        (c) => c !== course
      );
    } else if (id.startsWith("ach:")) {
      const achId = id.slice("ach:".length);
      working.achievements = working.achievements.filter((a) => a.id !== achId);
    } else if (id.startsWith("cert:")) {
      const certId = id.slice("cert:".length);
      working.certifications = working.certifications.filter(
        (c) => c.id !== certId
      );
    } else if (id.startsWith("lead:")) {
      const leadId = id.slice("lead:".length);
      working.leadership = working.leadership.filter((l) => l.id !== leadId);
    } else if (id.startsWith("lead-bullet:")) {
      const rest = id.slice("lead-bullet:".length);
      const lastColon = rest.lastIndexOf(":");
      if (lastColon > 0) {
        const leadId = rest.slice(0, lastColon);
        const bIdx = Number(rest.slice(lastColon + 1));
        if (!Number.isNaN(bIdx)) {
          leadBulletDrops.set(leadId, [
            ...(leadBulletDrops.get(leadId) ?? []),
            bIdx,
          ]);
        }
      }
    } else if (id.startsWith("exp:")) {
      const expId = id.slice("exp:".length);
      working.experience = working.experience.filter((e) => e.id !== expId);
    } else if (id.startsWith("exp-bullet:")) {
      const parts = id.slice("exp-bullet:".length).split(":::");
      if (parts.length === 3) {
        const key = `${parts[0]}:::${parts[1]}`;
        const bIdx = Number(parts[2]);
        if (!Number.isNaN(bIdx)) {
          expBulletDrops.set(key, [...(expBulletDrops.get(key) ?? []), bIdx]);
        }
      }
    }
  }

  for (const [projectId, indices] of projBulletDrops) {
    const proj = working.projects.find((p) => p.projectId === projectId);
    if (!proj) continue;
    for (const idx of [...indices].sort((a, b) => b - a)) {
      if (idx >= 0 && idx < proj.bullets.length) {
        proj.bullets.splice(idx, 1);
      }
    }
  }

  for (const [leadId, indices] of leadBulletDrops) {
    const lead = working.leadership.find((l) => l.id === leadId);
    if (!lead) continue;
    for (const idx of [...indices].sort((a, b) => b - a)) {
      if (idx >= 0 && idx < lead.bullets.length) {
        lead.bullets.splice(idx, 1);
      }
    }
  }

  for (const [key, indices] of expBulletDrops) {
    const [expId, subId] = key.split(":::");
    const exp = working.experience.find((e) => e.id === expId);
    const sub = exp?.subProjects.find((s) => s.id === subId);
    if (!sub) continue;
    for (const idx of [...indices].sort((a, b) => b - a)) {
      if (idx >= 0 && idx < sub.bullets.length) {
        sub.bullets.splice(idx, 1);
      }
    }
  }

  return fitResumeToOnePage(working).fittedContent;
}

/**
 * Suggests section-wise items the user can choose to drop to fit 1 page,
 * ranked from least JD-relevant to most JD-relevant.
 */
export function buildSectionTrimSuggestions(
  content: TailoredResumeContent,
  analysis?: JdAnalysis | null,
  jdText = ""
): TrimSuggestion[] {
  const jdTerms = extractJdTerms(analysis, jdText);
  const rankMap = new Map(
    (analysis?.projectRankings ?? []).map((r) => [r.projectId, r.score])
  );
  const baseH = estimateResumeHeightPt(content);

  const measureSave = (dropId: string): number => {
    const after = applySelectedTrimDrops(content, [dropId]);
    const h = estimateResumeHeightPt(after);
    return Math.max(4, Math.round(baseH - h));
  };

  const suggestions: TrimSuggestion[] = [];

  // 1. Projects (lowest fit projects & extra bullets)
  content.projects.forEach((proj, pIdx) => {
    const rankScore = rankMap.get(proj.projectId);
    const termMatches = countJdTermMatches(
      `${proj.title} ${proj.toolsLine} ${proj.bullets.join(" ")}`,
      jdTerms
    );
    const relevance =
      rankScore !== undefined ? rankScore : Math.min(95, termMatches * 14);

    if (content.projects.length > 2 || relevance < 50) {
      const id = `proj:${proj.projectId}`;
      suggestions.push({
        id,
        section: "projects",
        sectionTitle: "Projects",
        label: `Drop project: ${proj.title}`,
        reason:
          rankScore !== undefined
            ? `${rankScore}% JD fit${pIdx >= 2 ? " · lower priority" : ""}`
            : termMatches === 0
              ? "No JD keywords matched"
              : `${termMatches} JD match(es)`,
        estimatedSavePt: measureSave(id),
        relevanceScore: relevance,
      });
    }

    if (proj.bullets.length > 1) {
      proj.bullets.forEach((bullet, bIdx) => {
        // Suggest trimming extra bullets (2nd+ or lowest-matching)
        if (bIdx === 0 && proj.bullets.length <= 2) return;
        const bMatches = countJdTermMatches(bullet, jdTerms);
        const id = `proj-bullet:${proj.projectId}:${bIdx}`;
        suggestions.push({
          id,
          section: "projects",
          sectionTitle: "Projects",
          label: `Drop bullet #${bIdx + 1} in ${proj.title}`,
          detail: bullet,
          reason:
            bMatches === 0
              ? "No JD keywords matched in this bullet"
              : `Extra bullet (${bMatches} JD match)`,
          estimatedSavePt: measureSave(id),
          relevanceScore: bMatches * 15 + (bIdx === 0 ? 30 : 0),
        });
      });
    }
  });

  // 2. Technical Skills & Relevant Coursework
  content.skills.forEach((group) => {
    const groupMatches = countJdTermMatches(
      `${group.category} ${group.items.join(" ")}`,
      jdTerms
    );
    if (groupMatches === 0 || content.skills.length > 2) {
      const id = `skill-group:${group.id}`;
      suggestions.push({
        id,
        section: "skills",
        sectionTitle: "Skills & Coursework",
        label: `Drop skill group: ${group.category}`,
        detail: group.items.join(", "),
        reason:
          groupMatches === 0
            ? "0 skills matched JD keywords"
            : `${groupMatches} JD match(es)`,
        estimatedSavePt: measureSave(id),
        relevanceScore: groupMatches * 20,
      });
    }

    const unmatchedItems = group.items
      .filter((item) => countJdTermMatches(item, jdTerms) === 0)
      .slice(0, 8);
    unmatchedItems.forEach((item) => {
      const id = `skill-item:${group.id}:::${item}`;
      suggestions.push({
        id,
        section: "skills",
        sectionTitle: "Skills & Coursework",
        label: `Remove skill: ${item}`,
        detail: `Group: ${group.category}`,
        reason: "Not mentioned in JD",
        estimatedSavePt: measureSave(id),
        relevanceScore: 5,
      });
    });
  });

  content.relevantCoursework.forEach((course) => {
    const matches = countJdTermMatches(course, jdTerms);
    if (matches === 0 || content.relevantCoursework.length > 4) {
      const id = `coursework:${course}`;
      suggestions.push({
        id,
        section: "skills",
        sectionTitle: "Skills & Coursework",
        label: `Remove coursework: ${course}`,
        reason:
          matches === 0 ? "Not mentioned in JD" : `${matches} JD match(es)`,
        estimatedSavePt: measureSave(id),
        relevanceScore: matches * 18,
      });
    }
  });

  // 3. Achievements & Certifications
  content.achievements.forEach((ach) => {
    const matches = countJdTermMatches(
      `${ach.label} ${ach.description}`,
      jdTerms
    );
    const id = `ach:${ach.id}`;
    suggestions.push({
      id,
      section: "achievements",
      sectionTitle: "Achievements & Certifications",
      label: `Drop achievement: ${ach.label}`,
      detail: ach.description,
      reason:
        matches === 0
          ? "Not directly related to JD"
          : `${matches} JD match(es)`,
      estimatedSavePt: measureSave(id),
      relevanceScore: matches * 20,
    });
  });

  content.certifications.forEach((cert) => {
    const matches = countJdTermMatches(`${cert.name} ${cert.issuer}`, jdTerms);
    const id = `cert:${cert.id}`;
    suggestions.push({
      id,
      section: "achievements",
      sectionTitle: "Achievements & Certifications",
      label: `Drop certification: ${cert.name}`,
      detail: cert.issuer,
      reason:
        matches === 0 ? "Not mentioned in JD" : `${matches} JD match(es)`,
      estimatedSavePt: measureSave(id),
      relevanceScore: matches * 20,
    });
  });

  // 4. Leadership & Extracurricular
  content.leadership.forEach((lead) => {
    const matches = countJdTermMatches(
      `${lead.role} ${lead.organization} ${lead.bullets.join(" ")}`,
      jdTerms
    );
    const id = `lead:${lead.id}`;
    suggestions.push({
      id,
      section: "leadership",
      sectionTitle: "Leadership & Extracurricular",
      label: `Drop extracurricular: ${lead.role} (${lead.organization})`,
      reason:
        matches === 0
          ? "Optional / no JD keyword matches"
          : `${matches} JD match(es)`,
      estimatedSavePt: measureSave(id),
      relevanceScore: matches * 15,
    });

    if (lead.bullets.length > 1) {
      lead.bullets.forEach((bullet, bIdx) => {
        if (bIdx === 0) return;
        const idB = `lead-bullet:${lead.id}:${bIdx}`;
        suggestions.push({
          id: idB,
          section: "leadership",
          sectionTitle: "Leadership & Extracurricular",
          label: `Drop bullet #${bIdx + 1} from ${lead.role}`,
          detail: bullet,
          reason: "Extra extracurricular bullet",
          estimatedSavePt: measureSave(idB),
          relevanceScore: countJdTermMatches(bullet, jdTerms) * 15 + 10,
        });
      });
    }
  });

  // 5. Experience (extra bullets or older role)
  content.experience.forEach((exp) => {
    if (content.experience.length > 1) {
      const matches = countJdTermMatches(
        `${exp.role} ${exp.organization} ${exp.subProjects.flatMap((s) => s.bullets).join(" ")}`,
        jdTerms
      );
      const id = `exp:${exp.id}`;
      suggestions.push({
        id,
        section: "experience",
        sectionTitle: "Professional Experience",
        label: `Drop role: ${exp.role} (${exp.organization})`,
        reason:
          matches === 0 ? "Lowest JD overlap role" : `${matches} JD match(es)`,
        estimatedSavePt: measureSave(id),
        relevanceScore: matches * 18 + 20,
      });
    }

    exp.subProjects.forEach((sub) => {
      if (sub.bullets.length > 1) {
        sub.bullets.forEach((bullet, bIdx) => {
          if (bIdx === 0 && sub.bullets.length <= 2) return;
          const bMatches = countJdTermMatches(bullet, jdTerms);
          const id = `exp-bullet:${exp.id}:::${sub.id}:::${bIdx}`;
          suggestions.push({
            id,
            section: "experience",
            sectionTitle: "Professional Experience",
            label: `Drop bullet #${bIdx + 1} in ${sub.title || exp.role}`,
            detail: bullet,
            reason:
              bMatches === 0
                ? "No JD keywords matched"
                : `Extra experience bullet (${bMatches} match)`,
            estimatedSavePt: measureSave(id),
            relevanceScore: bMatches * 15 + 15,
          });
        });
      }
    });
  });

  return suggestions.sort((a, b) => a.relevanceScore - b.relevanceScore);
}
