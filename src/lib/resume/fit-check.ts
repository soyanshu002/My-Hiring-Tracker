import type { TailoredResumeContent } from "@/types/models";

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
 * Ensures the resume fits cleanly on 1 A4 page:
 * 1) Keeps exact 9.8pt template sizing whenever it fits naturally
 * 2) Applies gentle scaling only when overflowing
 * 3) Drops lowest-priority extra bullets only if still over 1 page
 */
export function fitResumeToOnePage(
  input: TailoredResumeContent
): FitCheckResult {
  const working: TailoredResumeContent = JSON.parse(
    JSON.stringify(input)
  ) as TailoredResumeContent;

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
      };
    }
  }

  for (let guard = 0; guard < 18; guard++) {
    let dropped = false;
    for (let pIdx = working.projects.length - 1; pIdx >= 0; pIdx--) {
      const proj = working.projects[pIdx];
      if (proj.bullets.length > 1) {
        const removed = proj.bullets.pop();
        if (removed) {
          working.fitMeta.droppedBullets.push(`${proj.title}: ${removed}`);
          dropped = true;
          break;
        }
      }
    }
    if (!dropped && working.experience.length > 0) {
      for (let eIdx = working.experience.length - 1; eIdx >= 0; eIdx--) {
        const subs = working.experience[eIdx].subProjects;
        for (let sIdx = subs.length - 1; sIdx >= 0; sIdx--) {
          if (subs[sIdx].bullets.length > 1) {
            const removed = subs[sIdx].bullets.pop();
            if (removed) {
              working.fitMeta.droppedBullets.push(
                `${subs[sIdx].title}: ${removed}`
              );
              dropped = true;
              break;
            }
          }
        }
        if (dropped) break;
      }
    }
    if (!dropped && working.leadership.length > 0) {
      for (let lIdx = working.leadership.length - 1; lIdx >= 0; lIdx--) {
        const lead = working.leadership[lIdx];
        if (lead.bullets.length > 1) {
          const removed = lead.bullets.pop();
          if (removed) {
            working.fitMeta.droppedBullets.push(`${lead.role}: ${removed}`);
            dropped = true;
            break;
          }
        }
      }
    }
    if (!dropped && working.projects.length > 3) {
      const removedProj = working.projects.pop();
      if (removedProj) {
        working.fitMeta.droppedBullets.push(
          `Dropped extra project: ${removedProj.title}`
        );
        dropped = true;
      }
    }
    if (!dropped) break;

    const h = estimateResumeHeightPt(working);
    if (h <= PRINTABLE_HEIGHT_PT) {
      return {
        fittedContent: working,
        fits: true,
        estimatedHeightPt: h,
        maxHeightPt: Math.round(PRINTABLE_HEIGHT_PT),
        fillPercent: Math.min(100, Math.round((h / PRINTABLE_HEIGHT_PT) * 100)),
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
  };
}
