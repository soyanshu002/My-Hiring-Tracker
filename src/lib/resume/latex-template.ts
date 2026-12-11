import { resolveSectionOrder } from "@/lib/resume/sections";
import type { ResumeSectionKey, TailoredResumeContent } from "@/types/models";

function escapeTex(str: string): string {
  return str
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}")
    .replace(/[\u2013\u2014]/g, "--")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B0C/gi, "$^\\circ\\text{C}$")
    .replace(/\u00B0/g, "$^\\circ$")
    .replace(/\u03B8/g, "$\\theta$");
}

function formatHandle(url: string): string {
  const cleaned = url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  const liMatch = cleaned.match(/^linkedin\.com\/in\/([^/?#]+)/i);
  if (liMatch) return liMatch[1];
  const ghMatch = cleaned.match(/^github\.com\/([^/?#]+)/i);
  if (ghMatch) return ghMatch[1];
  return cleaned;
}

function normalizeUrl(raw: string, basePrefix: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${basePrefix}${trimmed.replace(/^\/+/, "")}`;
}

export type LatexTier =
  | "spacious"
  | "relaxed"
  | "standard"
  | "fit95"
  | "compact";

export interface LatexRenderOptions {
  tier?: LatexTier;
  compact?: boolean;
  relaxed?: boolean;
}

interface TierConfig {
  fontSizePt: string;
  marginXCm: string;
  marginYCm: string;
  lineStretch: string;
  itemSepPt: string;
  secSpaceBefore: string;
  secSpaceAfter: string;
  postHeaderVspace: string;
  betweenSectionVspace: string;
  entryGapPt: string;
}

const TEMPLATE1_TIERS: Record<LatexTier, TierConfig> = {
  spacious: {
    fontSizePt: "10.8pt",
    marginXCm: "1.3cm",
    marginYCm: "1.35cm",
    lineStretch: "1.22",
    itemSepPt: "5pt",
    secSpaceBefore: "14pt",
    secSpaceAfter: "7pt",
    postHeaderVspace: "4pt",
    betweenSectionVspace: "6pt",
    entryGapPt: "5pt",
  },
  relaxed: {
    fontSizePt: "10.2pt",
    marginXCm: "1.25cm",
    marginYCm: "1.2cm",
    lineStretch: "1.12",
    itemSepPt: "3.5pt",
    secSpaceBefore: "10pt",
    secSpaceAfter: "5pt",
    postHeaderVspace: "0pt",
    betweenSectionVspace: "2pt",
    entryGapPt: "2.5pt",
  },
  standard: {
    fontSizePt: "9.8pt",
    marginXCm: "1.2cm",
    marginYCm: "1.05cm",
    lineStretch: "1.02",
    itemSepPt: "2pt",
    secSpaceBefore: "6pt",
    secSpaceAfter: "3.5pt",
    postHeaderVspace: "-6pt",
    betweenSectionVspace: "-4pt",
    entryGapPt: "0pt",
  },
  fit95: {
    fontSizePt: "9.5pt",
    marginXCm: "1.12cm",
    marginYCm: "1.0cm",
    lineStretch: "1.01",
    itemSepPt: "1.5pt",
    secSpaceBefore: "5pt",
    secSpaceAfter: "3pt",
    postHeaderVspace: "-8pt",
    betweenSectionVspace: "-5pt",
    entryGapPt: "0pt",
  },
  compact: {
    fontSizePt: "9.0pt",
    marginXCm: "1.02cm",
    marginYCm: "0.9cm",
    lineStretch: "0.97",
    itemSepPt: "1pt",
    secSpaceBefore: "4pt",
    secSpaceAfter: "2pt",
    postHeaderVspace: "-10pt",
    betweenSectionVspace: "-7pt",
    entryGapPt: "-1pt",
  },
};

function resolveTier(
  content: TailoredResumeContent,
  options: LatexRenderOptions
): LatexTier {
  const fScale = content.fitMeta.fontScale || 1;
  const sScale = content.fitMeta.spacingScale || 1;
  if (options.tier) return options.tier;
  if (options.compact || fScale < 0.96) return "compact";
  if (options.relaxed || sScale > 1.05) return "relaxed";
  return "standard";
}

function buildTemplate1Latex(
  content: TailoredResumeContent,
  tier: LatexTier
): string {
  const cfg = TEMPLATE1_TIERS[tier];

  const lines: string[] = [
    `\\documentclass[a4paper,${cfg.fontSizePt}]{article}`,
    `\\usepackage[left=${cfg.marginXCm},right=${cfg.marginXCm},top=${cfg.marginYCm},bottom=${cfg.marginYCm}]{geometry}`,
    "\\usepackage[T1]{fontenc}",
    "\\usepackage{lmodern}",
    "\\usepackage{amsmath}",
    "\\usepackage{xcolor}",
    "\\usepackage[hidelinks]{hyperref}",
    "\\usepackage{tabularx}",
    "\\usepackage{enumitem}",
    "\\usepackage{titlesec}",
    "\\usepackage{fontawesome5}",
    "\\usepackage{setspace}",
    "\\pagestyle{empty}",
    "\\setlength{\\parindent}{0pt}",
    "\\setlength{\\parskip}{0pt}",
    `\\renewcommand{\\baselinestretch}{${cfg.lineStretch}}`,
    "\\definecolor{SectionBlue}{RGB}{50,45,130}",
    "\\titleformat{\\section}",
    "{\\vspace{2pt}\\scshape\\large\\color{SectionBlue}}",
    "{}{0pt}{}",
    "[\\vspace{2pt}\\titlerule]",
    `\\titlespacing*{\\section}{0pt}{${cfg.secSpaceBefore}}{${cfg.secSpaceAfter}}`,
    `\\setlist[itemize]{leftmargin=*, itemsep=${cfg.itemSepPt}, topsep=2pt, parsep=0pt, partopsep=0pt}`,
    "\\renewcommand\\labelitemi{\\textbullet}",
    "\\newcommand{\\Entry}[4]{",
    "\\begin{tabularx}{\\textwidth}{@{}>{\\raggedright\\arraybackslash}X r@{}}",
    "\\textbf{#1} & #2 \\\\",
    "#3 & #4 \\\\",
    "\\end{tabularx}",
    "}",
    "\\newcommand{\\EntrySub}[3]{",
    "\\begin{tabularx}{\\textwidth}{@{}>{\\raggedright\\arraybackslash}X r@{}}",
    "\\if\\relax\\detokenize{#1#3}\\relax\\else\\textbf{#1} & \\textbf{#3} \\\\\\fi",
    "\\if\\relax\\detokenize{#2}\\relax\\else\\small\\textcolor{black!100!black}{#2} & \\\\\\fi",
    "\\end{tabularx}",
    "}",
    "\\newcommand{\\AchRow}[3]{",
    "\\begin{tabularx}{\\textwidth}{@{}>{\\raggedright\\arraybackslash}X r@{}}",
    "\\textbf{#1}\\if\\relax\\detokenize{#2}\\relax\\else: #2\\fi & \\textbf{#3} \\\\",
    "\\end{tabularx}",
    "}",
    "\\begin{document}",
  ];

  // Header
  const headerItems: string[] = [];
  if (content.header.linkedin) {
    const url = normalizeUrl(
      content.header.linkedin,
      "https://www.linkedin.com/in/"
    );
    headerItems.push(
      `\\faLinkedin\\ \\href{${url}}{${escapeTex(formatHandle(url))}}`
    );
  }
  if (content.header.email) {
    const email = content.header.email.trim();
    headerItems.push(
      `\\faEnvelope\\ \\href{mailto:${email}}{${escapeTex(email)}}`
    );
  }
  if (content.header.phone) {
    headerItems.push(`\\faPhone\\ ${escapeTex(content.header.phone.trim())}`);
  }
  if (content.header.github) {
    const url = normalizeUrl(content.header.github, "https://github.com/");
    headerItems.push(
      `\\faGithub\\ \\href{${url}}{${escapeTex(formatHandle(url))}}`
    );
  }
  if (content.header.portfolio) {
    const url = normalizeUrl(content.header.portfolio, "https://");
    headerItems.push(
      `\\faGlobe\\ \\href{${url}}{${escapeTex(formatHandle(url))}}`
    );
  }

  lines.push("\\begin{center}");
  lines.push(`{\\Large \\textbf{${escapeTex(content.header.name)}}}\\\\[1pt]`);
  lines.push("\\small");
  lines.push(headerItems.join(" \\,|\\, "));
  lines.push("\\end{center}");
  lines.push(`\\vspace{${cfg.postHeaderVspace}}`);

  const sectionBlocks: string[][] = [];
  const sectionOrder = resolveSectionOrder({
    templateId: "template_1",
    sectionOrder: content.sectionOrder,
  });

  for (const key of sectionOrder) {
    if (key === "education" && content.education.length > 0) {
      const block: string[] = ["\\section{Education}"];
      content.education.forEach((e, idx) => {
        const grade = e.gradeValue
          ? `\\textbf{${escapeTex(e.gradeLabel)}: ${escapeTex(e.gradeValue)}}`
          : "";
        block.push(
          `\\Entry{${escapeTex(e.institution)}}{${grade}}{${escapeTex(e.degree)}}{${escapeTex(e.dateRange)}}`
        );
        if (idx < content.education.length - 1) {
          block.push(`\\vspace{${cfg.entryGapPt}}`);
        }
      });
      sectionBlocks.push(block);
    } else if (key === "experience" && content.experience.length > 0) {
      const block: string[] = ["\\section{Professional Experience}"];
      content.experience.forEach((exp) => {
        block.push(
          `\\Entry{${escapeTex(exp.organization)}}{${escapeTex(exp.location)}}{${escapeTex(exp.role)}}{${escapeTex(exp.dateRange)}}`
        );
        if (exp.subProjects.length > 0) {
          exp.subProjects.forEach((sub, sIdx) => {
            const hasSubHeader =
              sub.title.trim().length > 0 ||
              sub.techStack.trim().length > 0 ||
              sub.dateRange.trim().length > 0;
            if (hasSubHeader) {
              block.push(sIdx === 0 ? "\\vspace{1pt}" : "\\vspace{3pt}");
              block.push(
                `\\EntrySub{${escapeTex(sub.title)}}{${escapeTex(sub.techStack)}}{${escapeTex(sub.dateRange)}}`
              );
            }
            if (sub.bullets.length > 0) {
              block.push(hasSubHeader ? "\\vspace{-2pt}" : "\\vspace{1pt}");
              block.push("\\begin{itemize}");
              sub.bullets.forEach((b) => {
                if (b.trim()) block.push(`\\item ${escapeTex(b.trim())}`);
              });
              block.push("\\end{itemize}");
            }
          });
        }
      });
      sectionBlocks.push(block);
    } else if (key === "projects" && content.projects.length > 0) {
      const block: string[] = ["\\section{Projects}"];
      content.projects.forEach((p, idx) => {
        const cleanLink = p.linkUrl?.trim() ?? "";
        const hasUrl = /^https?:\/\//i.test(cleanLink);
        const titleTex = hasUrl
          ? `${escapeTex(p.title)} \\,|\\, \\textcolor{black}{\\href{${cleanLink}}{\\faExternalLink*}}`
          : escapeTex(p.title);
        const rightCat = p.category
          ? `\\textbf{${escapeTex(p.category)}}`
          : p.duration
            ? `\\textbf{${escapeTex(p.duration)}}`
            : "";
        const rightDur =
          p.category && p.duration ? escapeTex(p.duration) : "";

        block.push(
          `\\Entry{${titleTex}}{${rightCat}}{${escapeTex(p.toolsLine)}}{${rightDur}}`
        );
        if (p.bullets.length > 0) {
          block.push("\\vspace{-3pt}");
          block.push("\\begin{itemize}");
          p.bullets.forEach((b) => {
            if (b.trim()) block.push(`\\item ${escapeTex(b.trim())}`);
          });
          block.push("\\end{itemize}");
        }
        if (idx < content.projects.length - 1) {
          block.push(`\\vspace{${cfg.entryGapPt}}`);
        }
      });
      sectionBlocks.push(block);
    } else if (key === "leadership" && content.leadership.length > 0) {
      const block: string[] = ["\\section{Leadership Experience}"];
      content.leadership.forEach((l, idx) => {
        block.push(
          `\\Entry{${escapeTex(l.role)}}{\\textbf{${escapeTex(l.organization)}}}{${escapeTex(l.context)}}{${escapeTex(l.dateRange)}}`
        );
        if (l.bullets.length > 0) {
          block.push("\\vspace{-3pt}");
          block.push("\\begin{itemize}");
          l.bullets.forEach((b) => {
            if (b.trim()) block.push(`\\item ${escapeTex(b.trim())}`);
          });
          block.push("\\end{itemize}");
        }
        if (idx < content.leadership.length - 1) {
          block.push(`\\vspace{${cfg.entryGapPt}}`);
        }
      });
      sectionBlocks.push(block);
    } else if (
      key === "achievements" &&
      (content.achievements.length > 0 || content.certifications.length > 0)
    ) {
      const block: string[] = ["\\section{Achievements}"];
      content.achievements.forEach((a) => {
        block.push(
          `\\AchRow{${escapeTex(a.label)}}{${escapeTex(a.description)}}{${escapeTex(a.year)}}`
        );
      });
      content.certifications.forEach((c) => {
        block.push(
          `\\AchRow{${escapeTex(c.name)}}{${escapeTex(c.issuer)}}{${escapeTex(c.date)}}`
        );
      });
      sectionBlocks.push(block);
    } else if (key === "skills") {
      const nonEmptySkills = content.skills.filter((g) => g.items.length > 0);
      if (nonEmptySkills.length > 0 || content.relevantCoursework.length > 0) {
        const block: string[] = [
          "\\section{Skills}",
          `\\begin{itemize}[leftmargin=0.15in, itemsep=${cfg.itemSepPt}, label={\\tiny$\\bullet$}]`,
        ];
        nonEmptySkills.forEach((g) => {
          block.push(
            `  \\item \\textbf{${escapeTex(g.category)}:} ${escapeTex(g.items.join(", "))}`
          );
        });
        if (content.relevantCoursework.length > 0) {
          block.push(
            `  \\item \\textbf{Relevant Coursework:} ${escapeTex(content.relevantCoursework.join(", "))}`
          );
        }
        block.push("\\end{itemize}");
        sectionBlocks.push(block);
      }
    }
  }

  sectionBlocks.forEach((block, idx) => {
    lines.push(...block);
    if (idx < sectionBlocks.length - 1) {
      lines.push(`\\vspace{${cfg.betweenSectionVspace}}`);
    }
  });

  lines.push("\\end{document}");
  return lines.join("\n");
}

function buildTemplate2Latex(
  content: TailoredResumeContent,
  tier: LatexTier
): string {
  const fontSizePt =
    tier === "spacious"
      ? "11.5pt"
      : tier === "relaxed"
        ? "11pt"
        : tier === "standard"
          ? "10.5pt"
          : tier === "fit95"
            ? "10pt"
            : "9.5pt";

  const secGapVspace =
    tier === "spacious"
      ? "4pt"
      : tier === "relaxed"
        ? "-4pt"
        : tier === "standard"
          ? "-8pt"
          : "-12pt";

  const itemAfterSpace =
    tier === "spacious" ? "0pt" : tier === "relaxed" ? "-1pt" : "-2pt";

  const lines: string[] = [
    `\\documentclass[letterpaper,${fontSizePt}]{article}`,
    "\\usepackage{latexsym}",
    "\\usepackage[empty]{fullpage}",
    "\\usepackage{titlesec}",
    "\\usepackage{marvosym}",
    "\\usepackage[usenames,dvipsnames]{color}",
    "\\usepackage{verbatim}",
    "\\usepackage{enumitem}",
    "\\usepackage[hidelinks]{hyperref}",
    "\\usepackage{fancyhdr}",
    "\\usepackage[english]{babel}",
    "\\usepackage{tabularx}",
    "\\usepackage{fontawesome5}",
    "\\usepackage{multicol}",
    "\\setlength{\\multicolsep}{-3.0pt}",
    "\\setlength{\\columnsep}{-1pt}",
    "\\input{glyphtounicode}",
    "\\pagestyle{fancy}",
    "\\fancyhf{}",
    "\\fancyfoot{}",
    "\\renewcommand{\\headrulewidth}{0pt}",
    "\\renewcommand{\\footrulewidth}{0pt}",
    "\\addtolength{\\oddsidemargin}{-0.6in}",
    "\\addtolength{\\evensidemargin}{-0.5in}",
    "\\addtolength{\\textwidth}{1.19in}",
    "\\addtolength{\\topmargin}{-.7in}",
    "\\addtolength{\\textheight}{1.4in}",
    "\\urlstyle{same}",
    "\\raggedbottom",
    "\\raggedright",
    "\\setlength{\\tabcolsep}{0in}",
    "\\titleformat{\\section}{",
    "  \\vspace{-4pt}\\scshape\\raggedright\\large\\bfseries",
    "}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]",
    "\\pdfgentounicode=1",
    `\\newcommand{\\resumeItem}[1]{\\item\\small{{#1 \\vspace{${itemAfterSpace}}}}}`,
    "\\newcommand{\\resumeSubheading}[4]{",
    "  \\vspace{-2pt}\\item",
    "    \\begin{tabularx}{\\textwidth}[t]{@{}>{\\raggedright\\arraybackslash}X r@{}}",
    "      \\textbf{#1} & \\textbf{\\small #2} \\\\",
    "      \\textit{\\small#3} & \\textit{\\small #4} \\\\",
    "    \\end{tabularx}\\vspace{-7pt}",
    "}",
    "\\renewcommand\\labelitemi{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}",
    "\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}",
    "\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.0in, label={}]}",
    "\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}",
    "\\newcommand{\\resumeItemListStart}{\\begin{itemize}}",
    "\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}",
    "\\begin{document}",
  ];

  // Header
  const contactParts: string[] = [];
  if (content.header.phone) {
    contactParts.push(
      `\\raisebox{-0.1\\height}\\faPhone\\ ${escapeTex(content.header.phone.trim())}`
    );
  }
  if (content.header.email) {
    const email = content.header.email.trim();
    contactParts.push(
      `\\href{mailto:${email}}{\\raisebox{-0.2\\height}\\faEnvelope\\ \\underline{${escapeTex(email)}}}`
    );
  }
  if (content.header.linkedin) {
    const url = normalizeUrl(
      content.header.linkedin,
      "https://www.linkedin.com/in/"
    );
    contactParts.push(
      `\\href{${url}}{\\raisebox{-0.2\\height}\\faLinkedin\\ \\underline{${escapeTex(formatHandle(url))}}}`
    );
  }
  if (content.header.github) {
    const url = normalizeUrl(content.header.github, "https://github.com/");
    contactParts.push(
      `\\href{${url}}{\\raisebox{-0.2\\height}\\faGithub\\ \\underline{${escapeTex(formatHandle(url))}}}`
    );
  }
  if (content.header.portfolio) {
    const url = normalizeUrl(content.header.portfolio, "https://");
    contactParts.push(
      `\\href{${url}}{\\raisebox{-0.2\\height}\\faGlobe\\ \\underline{${escapeTex(formatHandle(url))}}}`
    );
  }

  lines.push("\\begin{center}");
  lines.push(`    {\\Huge \\scshape ${escapeTex(content.header.name)}} \\\\ \\vspace{5pt}`);
  lines.push(`    \\small ${contactParts.join(" ~ ")}`);
  lines.push("    \\vspace{-8pt}");
  lines.push("\\end{center}");

  const t2Blocks: Array<{
    key: ResumeSectionKey;
    lines: string[];
    addGapAfter: boolean;
  }> = [];
  const sectionOrder = resolveSectionOrder({
    templateId: "template_2",
    sectionOrder: content.sectionOrder,
  });

  for (const key of sectionOrder) {
    if (key === "education" && content.education.length > 0) {
      const block: string[] = [
        "\\section{Education}",
        "  \\resumeSubHeadingListStart",
      ];
      content.education.forEach((e) => {
        const degreeWithGrade = e.gradeValue
          ? `${e.degree} (${e.gradeLabel}: ${e.gradeValue})`
          : e.degree;
        block.push("    \\resumeSubheading");
        block.push(
          `      {${escapeTex(e.institution)}}{${escapeTex(e.dateRange)}}`
        );
        block.push(
          `      {${escapeTex(degreeWithGrade)}}{${escapeTex(e.location ?? "")}}`
        );
      });
      block.push("  \\resumeSubHeadingListEnd");
      t2Blocks.push({ key, lines: block, addGapAfter: false });
    } else if (key === "coursework" && content.relevantCoursework.length > 0) {
      const block: string[] = [
        "\\section{Relevant Coursework}",
        "  \\begin{multicols}{3}",
        "    \\begin{itemize}[itemsep=-5pt, parsep=3pt]",
      ];
      content.relevantCoursework.forEach((course) => {
        block.push(`      \\item\\small ${escapeTex(course)}`);
      });
      block.push("    \\end{itemize}");
      block.push("  \\end{multicols}");
      block.push("  \\vspace*{2.0\\multicolsep}");
      t2Blocks.push({ key, lines: block, addGapAfter: false });
    } else if (key === "experience" && content.experience.length > 0) {
      const block: string[] = [
        "\\section{Work Experience}",
        "  \\resumeSubHeadingListStart",
      ];
      content.experience.forEach((exp) => {
        block.push("    \\resumeSubheading");
        block.push(
          `      {${escapeTex(exp.role)}}{${escapeTex(exp.dateRange || exp.subProjects[0]?.dateRange || "")}}`
        );
        block.push(
          `      {${escapeTex(exp.organization)}}{${escapeTex(exp.location)}}`
        );
        const bullets = exp.subProjects.flatMap((sp) => sp.bullets);
        if (bullets.length > 0) {
          block.push("      \\resumeItemListStart");
          bullets.forEach((b) => {
            if (b.trim()) {
              block.push(`        \\resumeItem{${escapeTex(b.trim())}}`);
            }
          });
          block.push("      \\resumeItemListEnd");
        }
      });
      block.push("  \\resumeSubHeadingListEnd");
      t2Blocks.push({ key, lines: block, addGapAfter: true });
    } else if (key === "projects" && content.projects.length > 0) {
      const block: string[] = [
        "\\section{Projects}",
        "  \\resumeSubHeadingListStart",
      ];
      content.projects.forEach((p) => {
        const cleanLink = p.linkUrl?.trim() ?? "";
        const hasUrl = /^https?:\/\//i.test(cleanLink);
        const rightLink = hasUrl
          ? `\\href{${cleanLink}}{${cleanLink.includes("github.com") ? "GitHub" : "Link"}}`
          : escapeTex(p.category || "");
        block.push("    \\resumeSubheading");
        block.push(
          `      {${escapeTex(p.title)}}{${escapeTex(p.duration || p.category)}}`
        );
        block.push(`      {${escapeTex(p.toolsLine)}}{${rightLink}}`);
        if (p.bullets.length > 0) {
          block.push("      \\resumeItemListStart");
          p.bullets.forEach((b) => {
            if (b.trim()) {
              block.push(`        \\resumeItem{${escapeTex(b.trim())}}`);
            }
          });
          block.push("      \\resumeItemListEnd");
        }
      });
      block.push("  \\resumeSubHeadingListEnd");
      t2Blocks.push({ key, lines: block, addGapAfter: true });
    } else if (
      key === "achievements" &&
      (content.achievements.length > 0 || content.certifications.length > 0)
    ) {
      const block: string[] = [
        "\\section{Achievements/Certifications}",
        "\\begin{itemize}[leftmargin=0.35in, itemsep=1pt, label={\\tiny$\\bullet$}]",
      ];
      content.certifications.forEach((c) => {
        const issuerStr = c.issuer ? ` -- ${escapeTex(c.issuer)}` : "";
        block.push(
          `  \\item \\begin{tabularx}{\\dimexpr\\linewidth-0.35in\\relax}[t]{@{}>{\\raggedright\\arraybackslash}X r@{}}\\small\\textbf{${escapeTex(c.name)}}${issuerStr} & \\small\\textbf{${escapeTex(c.date)}}\\end{tabularx}`
        );
      });
      content.achievements.forEach((a) => {
        const descStr = a.description ? ` -- ${escapeTex(a.description)}` : "";
        block.push(
          `  \\item \\begin{tabularx}{\\dimexpr\\linewidth-0.35in\\relax}[t]{@{}>{\\raggedright\\arraybackslash}X r@{}}\\small\\textbf{${escapeTex(a.label)}}${descStr} & \\small\\textbf{${escapeTex(a.year)}}\\end{tabularx}`
        );
      });
      block.push("\\end{itemize}");
      t2Blocks.push({ key, lines: block, addGapAfter: true });
    } else if (key === "skills") {
      const nonEmptySkills = content.skills.filter((g) => g.items.length > 0);
      if (nonEmptySkills.length > 0) {
        const block: string[] = [
          "\\section{Technical Skills}",
          "\\begin{itemize}[leftmargin=0.35in, itemsep=0pt, label={\\tiny$\\bullet$}]",
        ];
        nonEmptySkills.forEach((g) => {
          block.push(
            `  \\item \\textbf{${escapeTex(g.category)}}{: ${escapeTex(g.items.join(", "))}}`
          );
        });
        block.push("\\end{itemize}");
        t2Blocks.push({ key, lines: block, addGapAfter: true });
      }
    } else if (key === "leadership" && content.leadership.length > 0) {
      const block: string[] = [
        "\\section{Extracurricular Activities}",
        "  \\resumeSubHeadingListStart",
      ];
      content.leadership.forEach((l) => {
        block.push(
          `    \\resumeSubheading{${escapeTex(l.organization)}}{${escapeTex(l.dateRange)}}{${escapeTex(l.role)}}{${escapeTex(l.context)}}`
        );
        if (l.bullets.length > 0) {
          block.push("      \\resumeItemListStart");
          l.bullets.forEach((b) => {
            if (b.trim()) {
              block.push(`        \\resumeItem{${escapeTex(b.trim())}}`);
            }
          });
          block.push("      \\resumeItemListEnd");
        }
      });
      block.push("  \\resumeSubHeadingListEnd");
      t2Blocks.push({ key, lines: block, addGapAfter: true });
    }
  }

  t2Blocks.forEach((block, idx) => {
    lines.push(...block.lines);
    if (block.addGapAfter && idx < t2Blocks.length - 1) {
      lines.push(`\\vspace{${secGapVspace}}`);
    }
  });

  lines.push("\\end{document}");
  return lines.join("\n");
}

/**
 * Generates exact LaTeX matching either Template 1 (Resume_Template.txt)
 * or Template 2 (Resume_Template_2.txt).
 */
export function buildExactOverleafLatex(
  content: TailoredResumeContent,
  options: LatexRenderOptions = {}
): string {
  const tier = resolveTier(content, options);
  if (content.templateId === "template_2") {
    return buildTemplate2Latex(content, tier);
  }
  return buildTemplate1Latex(content, tier);
}
