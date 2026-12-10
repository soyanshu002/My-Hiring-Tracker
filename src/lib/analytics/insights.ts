import type {
  Application,
  ApplicationStatus,
  Project,
} from "@/types/models";

export interface WeeklyApplicationCount {
  weekLabel: string;
  weekStart: string;
  count: number;
}

export interface ProjectComboPerformance {
  key: string;
  projectTitles: string[];
  totalApplied: number;
  responses: number;
  responseRatePct: number;
}

export interface DashboardMetrics {
  totalApplications: number;
  appliedOrBeyondCount: number;
  responseCount: number;
  responseRatePct: number;
  statusCounts: Record<ApplicationStatus, number>;
  weeklyApplications: WeeklyApplicationCount[];
  topProjectCombos: ProjectComboPerformance[];
}

const RESPONSE_STATUSES = new Set<ApplicationStatus>([
  "Assessment",
  "Interview",
  "Offer",
]);

const APPLIED_OR_BEYOND_STATUSES = new Set<ApplicationStatus>([
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
]);

function startOfWeekIso(dateStr: string): string {
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return d.toISOString().slice(0, 10);
}

export function computeDashboardMetrics(
  applications: Application[],
  projects: Project[],
  referenceDate = new Date()
): DashboardMetrics {
  const statusCounts: Record<ApplicationStatus, number> = {
    Saved: 0,
    Applied: 0,
    Assessment: 0,
    Interview: 0,
    Offer: 0,
    Rejected: 0,
  };

  for (const app of applications) {
    statusCounts[app.status] = (statusCounts[app.status] ?? 0) + 1;
  }

  const appliedOrBeyond = applications.filter((a) =>
    APPLIED_OR_BEYOND_STATUSES.has(a.status)
  );
  const responses = applications.filter((a) =>
    RESPONSE_STATUSES.has(a.status)
  );

  const responseRatePct =
    appliedOrBeyond.length > 0
      ? Math.round((responses.length / appliedOrBeyond.length) * 100)
      : 0;

  // Last 6 weeks bucketed by Monday start
  const todayIso = referenceDate.toISOString().slice(0, 10);
  const currentMonday = new Date(`${startOfWeekIso(todayIso)}T00:00:00Z`);
  const weekBuckets = new Map<string, number>();
  const orderedWeeks: string[] = [];

  for (let i = 5; i >= 0; i--) {
    const wk = new Date(currentMonday);
    wk.setUTCDate(wk.getUTCDate() - i * 7);
    const iso = wk.toISOString().slice(0, 10);
    weekBuckets.set(iso, 0);
    orderedWeeks.push(iso);
  }

  for (const app of applications) {
    const basisDate = app.dateApplied || app.dateSaved;
    if (!basisDate) continue;
    const wkStart = startOfWeekIso(basisDate);
    if (weekBuckets.has(wkStart)) {
      weekBuckets.set(wkStart, (weekBuckets.get(wkStart) ?? 0) + 1);
    }
  }

  const weeklyApplications: WeeklyApplicationCount[] = orderedWeeks.map(
    (iso) => {
      const d = new Date(`${iso}T00:00:00Z`);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      return {
        weekLabel: label,
        weekStart: iso,
        count: weekBuckets.get(iso) ?? 0,
      };
    }
  );

  // Best-performing project combinations
  const projectsById = new Map(projects.map((p) => [p.id, p.title]));
  const comboMap = new Map<
    string,
    { ids: string[]; total: number; responses: number }
  >();

  for (const app of appliedOrBeyond) {
    if (app.selectedProjectIds.length === 0) continue;
    const sortedIds = [...app.selectedProjectIds].sort();
    const key = sortedIds.join("|");
    const entry = comboMap.get(key) ?? {
      ids: sortedIds,
      total: 0,
      responses: 0,
    };
    entry.total += 1;
    if (RESPONSE_STATUSES.has(app.status)) {
      entry.responses += 1;
    }
    comboMap.set(key, entry);
  }

  const topProjectCombos: ProjectComboPerformance[] = Array.from(
    comboMap.entries()
  )
    .map(([key, entry]) => ({
      key,
      projectTitles: entry.ids.map(
        (id) => projectsById.get(id) ?? id
      ),
      totalApplied: entry.total,
      responses: entry.responses,
      responseRatePct: Math.round((entry.responses / entry.total) * 100),
    }))
    .sort((a, b) => {
      if (b.responses !== a.responses) return b.responses - a.responses;
      if (b.responseRatePct !== a.responseRatePct) {
        return b.responseRatePct - a.responseRatePct;
      }
      return b.totalApplied - a.totalApplied;
    })
    .slice(0, 5);

  return {
    totalApplications: applications.length,
    appliedOrBeyondCount: appliedOrBeyond.length,
    responseCount: responses.length,
    responseRatePct,
    statusCounts,
    weeklyApplications,
    topProjectCombos,
  };
}

export function getFollowUpBuckets(
  applications: Application[],
  todayIso = new Date().toISOString().slice(0, 10)
): { overdue: Application[]; upcoming: Application[] } {
  const in7DaysDate = new Date(`${todayIso}T00:00:00Z`);
  in7DaysDate.setUTCDate(in7DaysDate.getUTCDate() + 7);
  const in7DaysIso = in7DaysDate.toISOString().slice(0, 10);

  const active = applications.filter(
    (a) =>
      Boolean(a.followUpDate) &&
      a.status !== "Rejected" &&
      a.status !== "Offer"
  );

  const overdue = active
    .filter((a) => a.followUpDate! <= todayIso)
    .sort((a, b) => a.followUpDate!.localeCompare(b.followUpDate!));

  const upcoming = active
    .filter((a) => a.followUpDate! > todayIso && a.followUpDate! <= in7DaysIso)
    .sort((a, b) => a.followUpDate!.localeCompare(b.followUpDate!));

  return { overdue, upcoming };
}

export function addDaysToIsoDate(baseIso: string, days: number): string {
  const d = new Date(`${baseIso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildFollowUpIcs(app: Application): string {
  const dateStr = (app.followUpDate || new Date().toISOString().slice(0, 10))
    .replace(/-/g, "");
  const uid = `${app.id}@applyeasy.app`;
  const summary = `Follow up: ${app.company} - ${app.role}`;
  const desc = `Check in on your ${app.role} application at ${app.company}.${
    app.contactPerson ? ` Contact: ${app.contactPerson}.` : ""
  }${app.jdUrl ? ` JD: ${app.jdUrl}` : ""}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ApplyEasy//Job Tracker//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTART;VALUE=DATE:${dateStr}`,
    `DTEND;VALUE=DATE:${dateStr}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc.replace(/\r?\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
