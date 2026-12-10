import { NextResponse } from "next/server";
import {
  readLocalDatabase,
  resetLocalDatabase,
  writeLocalDatabase,
} from "@/lib/db/local-server";
import {
  ApplicationSchema,
  JdAnalysisSchema,
  ProfileSchema,
  ProjectSchema,
  ResumeVersionSchema,
} from "@/lib/schemas";
import type { Project } from "@/types/models";

function getUidFromRequest(request: Request): string {
  const url = new URL(request.url);
  return url.searchParams.get("uid")?.trim() || "local-student";
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const uid = getUidFromRequest(request);
    const email = url.searchParams.get("email") ?? undefined;
    const name = url.searchParams.get("name") ?? undefined;
    const db = await readLocalDatabase(uid, { email, displayName: name });
    return NextResponse.json(db);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to read local store" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const uid = getUidFromRequest(request);
    const body = (await request.json()) as {
      action?: string;
      mode?: "demo" | "empty";
    };
    if (body.action === "reset") {
      const db = await resetLocalDatabase(uid, body.mode ?? "demo");
      return NextResponse.json(db);
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed local store POST" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const uid = getUidFromRequest(request);
    const body = (await request.json()) as {
      type: string;
      data?: unknown;
      projectId?: string;
      profile?: unknown;
      projects?: unknown;
    };
    const db = await readLocalDatabase(uid);

    if (body.type === "completeOnboarding") {
      const profParsed = ProfileSchema.safeParse(body.profile);
      if (!profParsed.success) {
        return NextResponse.json(
          { error: profParsed.error.issues.map((i) => i.message).join(", ") },
          { status: 400 }
        );
      }
      const nextProjects: Project[] = [];
      if (Array.isArray(body.projects)) {
        for (const item of body.projects) {
          const p = ProjectSchema.safeParse(item);
          if (p.success) nextProjects.push(p.data);
        }
      }
      db.profile = { ...profParsed.data, onboardingCompleted: true };
      db.projects = nextProjects.sort((a, b) => a.order - b.order);
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "profile") {
      const parsed = ProfileSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues.map((i) => i.message).join(", ") },
          { status: 400 }
        );
      }
      db.profile = parsed.data;
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "upsertProject") {
      const parsed = ProjectSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues.map((i) => i.message).join(", ") },
          { status: 400 }
        );
      }
      const proj = parsed.data;
      const idx = db.projects.findIndex((p) => p.id === proj.id);
      if (idx >= 0) {
        db.projects[idx] = proj;
      } else {
        db.projects.push(proj);
      }
      db.projects.sort((a, b) => a.order - b.order);
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "deleteProject" && body.projectId) {
      db.projects = db.projects
        .filter((p) => p.id !== body.projectId)
        .map((p, idx) => ({ ...p, order: idx }));
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "reorderProjects" && Array.isArray(body.data)) {
      db.projects = (body.data as Project[]).sort((a, b) => a.order - b.order);
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "upsertApplication") {
      const parsed = ApplicationSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues.map((i) => i.message).join(", ") },
          { status: 400 }
        );
      }
      const app = parsed.data;
      const idx = db.applications.findIndex((a) => a.id === app.id);
      if (idx >= 0) {
        db.applications[idx] = app;
      } else {
        db.applications.unshift(app);
      }
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "deleteApplication" && body.projectId) {
      const appId = body.projectId;
      db.applications = db.applications.filter((a) => a.id !== appId);
      db.jdAnalyses = db.jdAnalyses.filter((j) => j.applicationId !== appId);
      db.resumeVersions = db.resumeVersions.filter(
        (r) => r.applicationId !== appId
      );
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "upsertJdAnalysis") {
      const parsed = JdAnalysisSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues.map((i) => i.message).join(", ") },
          { status: 400 }
        );
      }
      const analysis = parsed.data;
      const idx = db.jdAnalyses.findIndex((j) => j.id === analysis.id);
      if (idx >= 0) {
        db.jdAnalyses[idx] = analysis;
      } else {
        db.jdAnalyses.unshift(analysis);
      }
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    if (body.type === "upsertResumeVersion") {
      const parsed = ResumeVersionSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues.map((i) => i.message).join(", ") },
          { status: 400 }
        );
      }
      const version = parsed.data;
      const idx = db.resumeVersions.findIndex((r) => r.id === version.id);
      if (idx >= 0) {
        db.resumeVersions[idx] = version;
      } else {
        db.resumeVersions.unshift(version);
      }
      await writeLocalDatabase(db, uid);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported update type" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed local store update" },
      { status: 500 }
    );
  }
}
