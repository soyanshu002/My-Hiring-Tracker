import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  CONTENT_WIDTH_PT,
  PAGE_MARGIN_BOTTOM_PT,
  PAGE_MARGIN_TOP_PT,
  PAGE_MARGIN_X_PT,
} from "@/lib/resume/fit-check";
import { buildExactOverleafLatex } from "@/lib/resume/latex-template";
import { resolveSectionOrder } from "@/lib/resume/sections";
import type { TailoredResumeContent } from "@/types/models";

// Exact SectionBlue from Resume_Template.txt: RGB(50, 45, 130)
const SECTION_BLUE = rgb(50 / 255, 45 / 255, 130 / 255);
const TEXT_BLACK = rgb(0.05, 0.05, 0.07);
const TEXT_MUTED = rgb(0.22, 0.22, 0.25);

function sanitizePdfText(input: string): string {
  return input
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/\u00B0/g, " deg ")
    .replace(/\u03B8/g, "theta")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function addLinkAnnotation(
  doc: PDFDocument,
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  height: number,
  url: string
) {
  const cleanUrl = url.trim();
  if (!/^(https?:\/\/|mailto:)/i.test(cleanUrl)) return;
  const linkAnnotation = doc.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Rect: [x, y - 2, x + width, y + height],
    Border: [0, 0, 0],
    A: {
      Type: "Action",
      S: "URI",
      URI: PDFString.of(cleanUrl),
    },
  });
  const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
  if (annots) {
    annots.push(doc.context.register(linkAnnotation));
  } else {
    page.node.set(
      PDFName.of("Annots"),
      doc.context.obj([doc.context.register(linkAnnotation)])
    );
  }
}

function formatHandle(url: string): string {
  const cleaned = url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  // Show clean handle for linkedin.com/in/handle and github.com/handle like Sample_Resume.pdf
  const liMatch = cleaned.match(/^linkedin\.com\/in\/([^/?#]+)/i);
  if (liMatch) return liMatch[1];
  const ghMatch = cleaned.match(/^github\.com\/([^/?#]+)/i);
  if (ghMatch) return ghMatch[1];
  return cleaned;
}

// Crisp vector icons matching FontAwesome5 in Sample_Resume.pdf
function drawContactIcon(
  page: PDFPage,
  kind: "linkedin" | "email" | "phone" | "github" | "portfolio",
  x: number,
  baselineY: number,
  fontBold: PDFFont
) {
  const yBottom = baselineY - 0.8;
  const s = 7.4;

  if (kind === "linkedin") {
    page.drawRectangle({
      x,
      y: yBottom,
      width: s,
      height: s,
      color: TEXT_BLACK,
      borderRadius: 1.2 as never,
    } as Parameters<PDFPage["drawRectangle"]>[0]);
    page.drawText("in", {
      x: x + 1.3,
      y: yBottom + 1.4,
      size: 5.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    return;
  }

  if (kind === "email") {
    page.drawRectangle({
      x,
      y: yBottom + 0.6,
      width: s + 0.8,
      height: s - 1.4,
      borderColor: TEXT_BLACK,
      borderWidth: 0.75,
    });
    page.drawLine({
      start: { x, y: yBottom + s - 0.8 },
      end: { x: x + (s + 0.8) / 2, y: yBottom + 2.7 },
      thickness: 0.7,
      color: TEXT_BLACK,
    });
    page.drawLine({
      start: { x: x + s + 0.8, y: yBottom + s - 0.8 },
      end: { x: x + (s + 0.8) / 2, y: yBottom + 2.7 },
      thickness: 0.7,
      color: TEXT_BLACK,
    });
    return;
  }

  if (kind === "phone") {
    page.drawLine({
      start: { x: x + 1.4, y: yBottom + 6.4 },
      end: { x: x + 2.6, y: yBottom + 4.4 },
      thickness: 1.4,
      color: TEXT_BLACK,
    });
    page.drawLine({
      start: { x: x + 2.2, y: yBottom + 4.6 },
      end: { x: x + 4.8, y: yBottom + 1.8 },
      thickness: 1.2,
      color: TEXT_BLACK,
    });
    page.drawLine({
      start: { x: x + 4.4, y: yBottom + 2.0 },
      end: { x: x + 6.4, y: yBottom + 0.8 },
      thickness: 1.4,
      color: TEXT_BLACK,
    });
    return;
  }

  if (kind === "github") {
    page.drawCircle({
      x: x + s / 2,
      y: yBottom + s / 2,
      size: s / 2,
      color: TEXT_BLACK,
    });
    // Small white inner silhouette
    page.drawCircle({
      x: x + s / 2,
      y: yBottom + s / 2 - 0.3,
      size: 1.9,
      color: rgb(1, 1, 1),
    });
    page.drawRectangle({
      x: x + s / 2 - 1.1,
      y: yBottom + 0.2,
      width: 2.2,
      height: 2.2,
      color: rgb(1, 1, 1),
    });
    return;
  }

  // Portfolio globe circle
  page.drawCircle({
    x: x + s / 2,
    y: yBottom + s / 2,
    size: s / 2 - 0.3,
    borderColor: TEXT_BLACK,
    borderWidth: 0.75,
  });
}

function drawExternalLinkIcon(
  page: PDFPage,
  x: number,
  baselineY: number
) {
  const s = 6.2;
  const y = baselineY;
  // Open square box
  page.drawLine({
    start: { x, y },
    end: { x: x + s - 1, y },
    thickness: 0.75,
    color: TEXT_BLACK,
  });
  page.drawLine({
    start: { x, y },
    end: { x, y: y + s - 1 },
    thickness: 0.75,
    color: TEXT_BLACK,
  });
  page.drawLine({
    start: { x, y: y + s - 1 },
    end: { x: x + s * 0.48, y: y + s - 1 },
    thickness: 0.75,
    color: TEXT_BLACK,
  });
  page.drawLine({
    start: { x: x + s - 1, y },
    end: { x: x + s - 1, y: y + s * 0.48 },
    thickness: 0.75,
    color: TEXT_BLACK,
  });
  // Diagonal arrow out top-right
  page.drawLine({
    start: { x: x + 2.2, y: y + 2.2 },
    end: { x: x + s + 0.5, y: y + s + 0.5 },
    thickness: 0.85,
    color: TEXT_BLACK,
  });
  page.drawLine({
    start: { x: x + s - 1.8, y: y + s + 0.5 },
    end: { x: x + s + 0.5, y: y + s + 0.5 },
    thickness: 0.85,
    color: TEXT_BLACK,
  });
  page.drawLine({
    start: { x: x + s + 0.5, y: y + s - 1.8 },
    end: { x: x + s + 0.5, y: y + s + 0.5 },
    thickness: 0.85,
    color: TEXT_BLACK,
  });
}

export function buildResumeFilename(
  fullName: string,
  company: string,
  role: string,
  ext: "pdf" | "tex" = "pdf"
): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "Candidate";
  const lastName = parts.length > 1 ? parts[parts.length - 1] : "Resume";

  const clean = (s: string) =>
    s
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32) || "Item";

  return `${clean(firstName)}_${clean(lastName)}_${clean(company)}_${clean(role)}.${ext}`;
}

export async function exportResumeToPdfBytes(
  content: TailoredResumeContent
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${content.header.name} - Resume`);
  doc.setAuthor(content.header.name);
  doc.setCreator("ApplyEasy ATS Resume Builder");

  const page = doc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
  const fontRegular = await doc.embedFont(StandardFonts.TimesRoman);
  const fontBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const isT2 = content.templateId === "template_2";
  const accentColor = isT2 ? TEXT_BLACK : SECTION_BLUE;

  const fScale = Math.min(1.06, Math.max(0.86, content.fitMeta.fontScale || 1));
  const sScale = Math.min(1.2, Math.max(0.74, content.fitMeta.spacingScale || 1));

  // Proportions matched directly to Resume_Template.txt (9.8pt body, \Large name, \small secondary)
  const bodySize = 9.8 * fScale;
  const smallSize = 8.9 * fScale;
  const nameSize = 14.4 * fScale;
  const lineHeight = bodySize * 1.22;

  let y = A4_HEIGHT_PT - PAGE_MARGIN_TOP_PT;

  const canDraw = (needed = lineHeight) => y - needed >= PAGE_MARGIN_BOTTOM_PT;

  // Renders LaTeX \scshape\large\color{SectionBlue} (first letter larger, remaining letters small-caps) + rule
  function drawSectionHeader(title: string) {
    if (!canDraw(20)) return;
    y -= 5.5 * sScale;

    const words = sanitizePdfText(title).split(" ");
    const capSize = 11.8 * fScale;
    const scSize = 9.0 * fScale;
    let cx = PAGE_MARGIN_X_PT;

    words.forEach((word, wIdx) => {
      if (!word) return;
      const first = word[0].toUpperCase();
      const rest = word.slice(1).toUpperCase();
      page.drawText(first, {
        x: cx,
        y,
        size: capSize,
        font: isT2 ? fontBold : fontRegular,
        color: accentColor,
      });
      cx += (isT2 ? fontBold : fontRegular).widthOfTextAtSize(first, capSize);
      if (rest) {
        page.drawText(rest, {
          x: cx,
          y,
          size: scSize,
          font: isT2 ? fontBold : fontRegular,
          color: accentColor,
        });
        cx += (isT2 ? fontBold : fontRegular).widthOfTextAtSize(rest, scSize);
      }
      if (wIdx < words.length - 1) {
        cx += 3.6;
      }
    });

    y -= 3.2 * sScale;
    page.drawLine({
      start: { x: PAGE_MARGIN_X_PT, y },
      end: { x: A4_WIDTH_PT - PAGE_MARGIN_X_PT, y },
      thickness: isT2 ? 0.65 : 0.5,
      color: accentColor,
    });
    y -= 10.5 * sScale;
  }

  function drawTwoColRow(
    leftText: string,
    rightText: string,
    leftBold: boolean,
    rightBold: boolean,
    size = bodySize,
    linkUrl?: string,
    showExternalIcon = false
  ) {
    if (!canDraw()) return;
    const leftClean = sanitizePdfText(leftText);
    const rightClean = sanitizePdfText(rightText);
    const leftFont = leftBold ? fontBold : fontRegular;
    const rightFont = rightBold ? fontBold : fontRegular;

    const rightW = rightClean ? rightFont.widthOfTextAtSize(rightClean, size) : 0;
    const iconExtraW = showExternalIcon ? 18 : 0;
    const maxLeftW =
      CONTENT_WIDTH_PT - (rightW > 0 ? rightW + 12 : 0) - iconExtraW;

    const leftLines = wrapLines(leftClean, leftFont, size, maxLeftW);
    const firstLeft = leftLines[0] ?? "";
    page.drawText(firstLeft, {
      x: PAGE_MARGIN_X_PT,
      y,
      size,
      font: leftFont,
      color: TEXT_BLACK,
    });

    const firstLeftW = fontRegular.widthOfTextAtSize(firstLeft, size);
    const actualLeftW = leftFont.widthOfTextAtSize(firstLeft, size);

    if (showExternalIcon && firstLeft) {
      const sepX = PAGE_MARGIN_X_PT + actualLeftW + 5;
      page.drawText("|", {
        x: sepX,
        y,
        size,
        font: fontRegular,
        color: TEXT_BLACK,
      });
      const iconX = sepX + 7;
      drawExternalLinkIcon(page, iconX, y + 0.6);
      if (linkUrl) {
        addLinkAnnotation(doc, page, iconX, y, 9, size, linkUrl);
      }
    } else if (linkUrl && firstLeft) {
      addLinkAnnotation(
        doc,
        page,
        PAGE_MARGIN_X_PT,
        y,
        Math.max(firstLeftW, actualLeftW),
        size,
        linkUrl
      );
    }

    if (rightClean) {
      page.drawText(rightClean, {
        x: A4_WIDTH_PT - PAGE_MARGIN_X_PT - rightW,
        y,
        size,
        font: rightFont,
        color: TEXT_BLACK,
      });
    }

    y -= lineHeight;
    for (let i = 1; i < leftLines.length; i++) {
      if (!canDraw()) break;
      page.drawText(leftLines[i], {
        x: PAGE_MARGIN_X_PT,
        y,
        size,
        font: leftFont,
        color: TEXT_BLACK,
      });
      y -= lineHeight;
    }
  }

  function drawBullet(text: string) {
    const bulletIndent = 14;
    const lines = wrapLines(
      text,
      fontRegular,
      bodySize,
      CONTENT_WIDTH_PT - bulletIndent
    );
    if (lines.length === 0 || !canDraw()) return;

    // Solid circular bullet dot matching LaTeX \textbullet
    page.drawCircle({
      x: PAGE_MARGIN_X_PT + 5.5,
      y: y + bodySize * 0.32,
      size: 1.45 * fScale,
      color: TEXT_BLACK,
    });

    for (let i = 0; i < lines.length; i++) {
      if (!canDraw()) break;
      page.drawText(lines[i], {
        x: PAGE_MARGIN_X_PT + bulletIndent,
        y,
        size: bodySize,
        font: fontRegular,
        color: TEXT_BLACK,
      });
      y -= lineHeight;
    }
    y -= 1.4 * sScale;
  }

  // -------------------- Header --------------------
  const nameClean = sanitizePdfText(content.header.name);
  const nameW = fontBold.widthOfTextAtSize(nameClean, nameSize);
  page.drawText(nameClean, {
    x: (A4_WIDTH_PT - nameW) / 2,
    y,
    size: nameSize,
    font: fontBold,
    color: TEXT_BLACK,
  });
  y -= 13.5 * sScale;

  const contactSegments: Array<{
    kind: "linkedin" | "email" | "phone" | "github" | "portfolio";
    label: string;
    url?: string;
  }> = [];

  if (content.header.linkedin) {
    const raw = content.header.linkedin.trim();
    const url = /^https?:\/\//i.test(raw)
      ? raw
      : `https://www.linkedin.com/in/${raw}`;
    contactSegments.push({
      kind: "linkedin",
      label: formatHandle(url),
      url,
    });
  }
  if (content.header.email) {
    contactSegments.push({
      kind: "email",
      label: content.header.email.trim(),
      url: `mailto:${content.header.email.trim()}`,
    });
  }
  if (content.header.phone) {
    contactSegments.push({
      kind: "phone",
      label: content.header.phone.trim(),
    });
  }
  if (content.header.github) {
    const raw = content.header.github.trim();
    const url = /^https?:\/\//i.test(raw) ? raw : `https://github.com/${raw}`;
    contactSegments.push({
      kind: "github",
      label: formatHandle(url),
      url,
    });
  }
  if (content.header.portfolio) {
    const raw = content.header.portfolio.trim();
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    contactSegments.push({
      kind: "portfolio",
      label: formatHandle(url),
      url,
    });
  }

  const iconW = 11.2;
  const sep = "  |  ";
  const sepW = fontRegular.widthOfTextAtSize(sep, smallSize);
  const totalContactW = contactSegments.reduce(
    (acc, seg, idx) =>
      acc +
      iconW +
      fontRegular.widthOfTextAtSize(sanitizePdfText(seg.label), smallSize) +
      (idx < contactSegments.length - 1 ? sepW : 0),
    0
  );

  let cx = Math.max(PAGE_MARGIN_X_PT, (A4_WIDTH_PT - totalContactW) / 2);
  contactSegments.forEach((seg, idx) => {
    const label = sanitizePdfText(seg.label);
    const labelW = fontRegular.widthOfTextAtSize(label, smallSize);

    drawContactIcon(page, seg.kind, cx, y, fontBold);
    cx += iconW;

    page.drawText(label, {
      x: cx,
      y,
      size: smallSize,
      font: fontRegular,
      color: TEXT_BLACK,
    });

    if (seg.url) {
      addLinkAnnotation(
        doc,
        page,
        cx - iconW,
        y,
        iconW + labelW,
        smallSize,
        seg.url
      );
    }

    cx += labelW;
    if (idx < contactSegments.length - 1) {
      page.drawText(sep, {
        x: cx,
        y,
        size: smallSize,
        font: fontRegular,
        color: TEXT_MUTED,
      });
      cx += sepW;
    }
  });
  y -= 7 * sScale;

  function drawSkillRows(rows: Array<{ label: string; value: string }>) {
    for (const row of rows) {
      if (!canDraw()) break;
      const labelClean = sanitizePdfText(row.label);
      const textStartX = PAGE_MARGIN_X_PT + 14;
      const labelW = fontBold.widthOfTextAtSize(labelClean, bodySize) + 4;
      const firstLineMaxW = A4_WIDTH_PT - PAGE_MARGIN_X_PT - (textStartX + labelW);
      const firstLineWords = sanitizePdfText(row.value).split(" ").filter(Boolean);

      let firstLine = "";
      let idx = 0;
      for (; idx < firstLineWords.length; idx++) {
        const cand = firstLine ? `${firstLine} ${firstLineWords[idx]}` : firstLineWords[idx];
        if (fontRegular.widthOfTextAtSize(cand, bodySize) <= firstLineMaxW || !firstLine) {
          firstLine = cand;
        } else {
          break;
        }
      }
      const remainingText = firstLineWords.slice(idx).join(" ");
      const contLines = remainingText
        ? wrapLines(remainingText, fontRegular, bodySize, CONTENT_WIDTH_PT - 14)
        : [];

      page.drawCircle({
        x: PAGE_MARGIN_X_PT + 5.5,
        y: y + bodySize * 0.32,
        size: 1.25 * fScale,
        color: TEXT_BLACK,
      });
      page.drawText(labelClean, {
        x: textStartX,
        y,
        size: bodySize,
        font: fontBold,
        color: TEXT_BLACK,
      });

      if (firstLine) {
        page.drawText(firstLine, {
          x: textStartX + labelW,
          y,
          size: bodySize,
          font: fontRegular,
          color: TEXT_BLACK,
        });
      }
      y -= lineHeight;
      for (const line of contLines) {
        if (!canDraw()) break;
        page.drawText(line, {
          x: textStartX,
          y,
          size: bodySize,
          font: fontRegular,
          color: TEXT_BLACK,
        });
        y -= lineHeight;
      }
      y -= 1.2 * sScale;
    }
  }

  const sectionOrder = resolveSectionOrder(content);
  for (const sectionKey of sectionOrder) {
    if (sectionKey === "education" && content.education.length > 0) {
      drawSectionHeader("Education");
      for (const edu of content.education) {
        const gradeStr = edu.gradeValue
          ? `${edu.gradeLabel}: ${edu.gradeValue}`
          : "";
        drawTwoColRow(edu.institution, gradeStr, true, true);
        drawTwoColRow(edu.degree, edu.dateRange, false, false);
        y -= 1.2 * sScale;
      }
    } else if (
      sectionKey === "coursework" &&
      isT2 &&
      content.relevantCoursework.length > 0
    ) {
      drawSectionHeader("Relevant Coursework");
      drawBullet(content.relevantCoursework.join("  |  "));
    } else if (sectionKey === "experience" && content.experience.length > 0) {
      drawSectionHeader(isT2 ? "Work Experience" : "Professional Experience");
      for (const exp of content.experience) {
        drawTwoColRow(exp.organization, exp.location, true, false);
        drawTwoColRow(exp.role, exp.dateRange, false, false);
        for (const sub of exp.subProjects) {
          const hasSubTitleOrDate =
            sub.title.trim().length > 0 || sub.dateRange.trim().length > 0;
          if (hasSubTitleOrDate) {
            y -= 2 * sScale;
            drawTwoColRow(sub.title, sub.dateRange, true, true);
          }
          if (sub.techStack.trim()) {
            drawTwoColRow(sub.techStack, "", false, false, smallSize);
          }
          for (const bullet of sub.bullets) {
            drawBullet(bullet);
          }
        }
        y -= 1.5 * sScale;
      }
    } else if (sectionKey === "projects" && content.projects.length > 0) {
      drawSectionHeader("Projects");
      for (const proj of content.projects) {
        const hasLink = Boolean(
          proj.linkUrl && /^(https?:\/\/|mailto:)/i.test(proj.linkUrl.trim())
        );
        drawTwoColRow(
          proj.title,
          proj.category || proj.duration,
          true,
          true,
          bodySize,
          proj.linkUrl,
          hasLink
        );
        if (proj.toolsLine) {
          drawTwoColRow(
            proj.toolsLine,
            proj.category && proj.duration ? proj.duration : "",
            false,
            false,
            smallSize
          );
        }
        for (const bullet of proj.bullets) {
          drawBullet(bullet);
        }
        y -= 2 * sScale;
      }
    } else if (sectionKey === "leadership" && content.leadership.length > 0) {
      drawSectionHeader(
        isT2 ? "Extracurricular Activities" : "Leadership Experience"
      );
      for (const lead of content.leadership) {
        drawTwoColRow(lead.role, lead.organization, true, true);
        drawTwoColRow(lead.context, lead.dateRange, false, false);
        for (const bullet of lead.bullets) {
          drawBullet(bullet);
        }
        y -= 1.2 * sScale;
      }
    } else if (
      sectionKey === "achievements" &&
      (content.achievements.length > 0 || content.certifications.length > 0)
    ) {
      drawSectionHeader(isT2 ? "Achievements/Certifications" : "Achievements");
      for (const cert of content.certifications) {
        drawTwoColRow(
          cert.issuer ? `${cert.name} - ${cert.issuer}` : cert.name,
          cert.date,
          false,
          isT2
        );
      }
      for (const ach of content.achievements) {
        drawTwoColRow(
          ach.description ? `${ach.label}: ${ach.description}` : ach.label,
          ach.year,
          false,
          isT2
        );
      }
    } else if (sectionKey === "skills") {
      const nonEmptySkills = content.skills.filter((g) => g.items.length > 0);
      const includeInlineCoursework =
        !isT2 && content.relevantCoursework.length > 0;
      if (nonEmptySkills.length > 0 || includeInlineCoursework) {
        drawSectionHeader(isT2 ? "Technical Skills" : "Skills");
        const rows: Array<{ label: string; value: string }> = nonEmptySkills.map(
          (g) => ({
            label: `${g.category}:`,
            value: g.items.join(", "),
          })
        );
        if (includeInlineCoursework) {
          rows.push({
            label: "Relevant Coursework:",
            value: content.relevantCoursework.join(", "),
          });
        }
        drawSkillRows(rows);
      }
    }
  }

  return await doc.save();
}

export function generateLatexSource(content: TailoredResumeContent): string {
  return buildExactOverleafLatex(content);
}
