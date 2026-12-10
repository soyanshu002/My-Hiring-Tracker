import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase/client";
import {
  readCachedDatabase,
  writeCachedDatabase,
} from "@/lib/offline/idb-cache";
import {
  createEmptyDatabase,
  INITIAL_DATABASE,
  SEED_PROFILE,
  SEED_PROJECTS,
} from "@/lib/seed-data";
import type {
  AppDatabase,
  Application,
  JdAnalysis,
  Profile,
  Project,
  ResumeVersion,
} from "@/types/models";

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

async function localApi<T>(
  uid: string,
  method: "GET" | "PUT" | "POST",
  body?: unknown,
  queryParams?: Record<string, string>
): Promise<T> {
  const params = new URLSearchParams({ uid, ...(queryParams ?? {}) });
  const res = await fetch(`/api/local-store?${params.toString()}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Local store request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadDatabase(
  uid: string,
  userMeta?: { email?: string; displayName?: string }
): Promise<AppDatabase> {
  if (!isFirebaseConfigured()) {
    try {
      const localDb = await localApi<AppDatabase>(uid, "GET", undefined, {
        ...(userMeta?.email ? { email: userMeta.email } : {}),
        ...(userMeta?.displayName ? { name: userMeta.displayName } : {}),
      });
      await writeCachedDatabase(uid, localDb);
      return localDb;
    } catch (err) {
      const cached = await readCachedDatabase(uid);
      if (cached) return cached;
      throw err;
    }
  }

  try {
    const db = getFirebaseDb();
    const profileRef = doc(db, "users", uid, "profile", "main");
    const profileSnap = await getDoc(profileRef);

    const projectsSnap = await getDocs(
      query(collection(db, "users", uid, "projects"), orderBy("order", "asc"))
    );

    // Multi-tenant: brand-new Firebase users start with an empty onboarding profile
    if (!profileSnap.exists() && projectsSnap.empty) {
      const fresh = createEmptyDatabase(userMeta?.email, userMeta?.displayName);
      await writeCachedDatabase(uid, fresh);
      return fresh;
    }

    const profile = profileSnap.exists()
      ? ({
          ...createEmptyDatabase(userMeta?.email, userMeta?.displayName).profile,
          ...(profileSnap.data() as Partial<Profile>),
        } as Profile)
      : createEmptyDatabase(userMeta?.email, userMeta?.displayName).profile;

    const projects = projectsSnap.docs.map((d) => d.data() as Project);

    const [appsSnap, analysesSnap, resumesSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "users", uid, "applications"),
          orderBy("dateSaved", "desc")
        )
      ),
      getDocs(collection(db, "users", uid, "jd_analyses")),
      getDocs(collection(db, "users", uid, "resume_versions")),
    ]);

    const applications = appsSnap.docs.map((d) => d.data() as Application);
    const jdAnalyses = analysesSnap.docs.map((d) => d.data() as JdAnalysis);
    const resumeVersions = resumesSnap.docs.map(
      (d) => d.data() as ResumeVersion
    );

    const result: AppDatabase = {
      ...INITIAL_DATABASE,
      profile,
      projects,
      applications,
      jdAnalyses,
      resumeVersions,
    };
    await writeCachedDatabase(uid, result);
    return result;
  } catch (err) {
    const cached = await readCachedDatabase(uid);
    if (cached) return cached;
    throw err;
  }
}

export async function saveOnboardingResult(
  uid: string,
  profile: Profile,
  projects: Project[]
): Promise<{ profile: Profile; projects: Project[] }> {
  const finalizedProfile: Profile = {
    ...profile,
    onboardingCompleted: true,
    updatedAt: new Date().toISOString(),
  };
  const finalizedProjects = projects.map((p, idx) => ({
    ...p,
    order: idx,
    updatedAt: new Date().toISOString(),
  }));

  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", {
      type: "completeOnboarding",
      profile: finalizedProfile,
      projects: finalizedProjects,
    });
    return { profile: finalizedProfile, projects: finalizedProjects };
  }

  const db = getFirebaseDb();
  const existingProjects = await getDocs(
    collection(db, "users", uid, "projects")
  );
  const batch = writeBatch(db);
  for (const d of existingProjects.docs) {
    batch.delete(d.ref);
  }
  batch.set(
    doc(db, "users", uid, "profile", "main"),
    stripUndefined(finalizedProfile)
  );
  for (const project of finalizedProjects) {
    batch.set(
      doc(db, "users", uid, "projects", project.id),
      stripUndefined(project)
    );
  }
  await batch.commit();
  return { profile: finalizedProfile, projects: finalizedProjects };
}

export async function seedUserInFirestore(uid: string): Promise<void> {
  if (!isFirebaseConfigured()) {
    await localApi<AppDatabase>(uid, "POST", { action: "reset", mode: "demo" });
    return;
  }

  const db = getFirebaseDb();
  const batch = writeBatch(db);

  batch.set(
    doc(db, "users", uid, "profile", "main"),
    stripUndefined(SEED_PROFILE)
  );

  for (const project of SEED_PROJECTS) {
    batch.set(
      doc(db, "users", uid, "projects", project.id),
      stripUndefined(project)
    );
  }

  await batch.commit();
}

export async function saveProfile(
  uid: string,
  profile: Profile
): Promise<Profile> {
  const updated: Profile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "profile", data: updated });
    return updated;
  }

  const db = getFirebaseDb();
  await setDoc(
    doc(db, "users", uid, "profile", "main"),
    stripUndefined(updated)
  );
  return updated;
}

export async function upsertProject(
  uid: string,
  project: Project
): Promise<Project> {
  const updated: Project = {
    ...project,
    updatedAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "upsertProject", data: updated });
    return updated;
  }

  const db = getFirebaseDb();
  await setDoc(
    doc(db, "users", uid, "projects", updated.id),
    stripUndefined(updated)
  );
  return updated;
}

export async function removeProject(
  uid: string,
  projectId: string
): Promise<void> {
  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "deleteProject", projectId });
    return;
  }

  const db = getFirebaseDb();
  await deleteDoc(doc(db, "users", uid, "projects", projectId));
}

export async function reorderProjects(
  uid: string,
  projects: Project[]
): Promise<Project[]> {
  const reordered = projects.map((p, index) => ({
    ...p,
    order: index,
    updatedAt: new Date().toISOString(),
  }));

  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "reorderProjects", data: reordered });
    return reordered;
  }

  const db = getFirebaseDb();
  const batch = writeBatch(db);
  for (const project of reordered) {
    batch.set(
      doc(db, "users", uid, "projects", project.id),
      stripUndefined(project)
    );
  }
  await batch.commit();
  return reordered;
}

export async function upsertApplication(
  uid: string,
  application: Application
): Promise<Application> {
  const updated: Application = {
    ...application,
    updatedAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "upsertApplication", data: updated });
    return updated;
  }

  const db = getFirebaseDb();
  await setDoc(
    doc(db, "users", uid, "applications", updated.id),
    stripUndefined(updated)
  );
  return updated;
}

export async function removeApplication(
  uid: string,
  applicationId: string
): Promise<void> {
  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", {
      type: "deleteApplication",
      projectId: applicationId,
    });
    return;
  }

  const db = getFirebaseDb();
  await deleteDoc(doc(db, "users", uid, "applications", applicationId));
}

export async function upsertJdAnalysis(
  uid: string,
  analysis: JdAnalysis
): Promise<JdAnalysis> {
  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "upsertJdAnalysis", data: analysis });
    return analysis;
  }

  const db = getFirebaseDb();
  await setDoc(
    doc(db, "users", uid, "jd_analyses", analysis.id),
    stripUndefined(analysis)
  );
  return analysis;
}

export async function upsertResumeVersion(
  uid: string,
  version: ResumeVersion
): Promise<ResumeVersion> {
  if (!isFirebaseConfigured()) {
    await localApi(uid, "PUT", { type: "upsertResumeVersion", data: version });
    return version;
  }

  const db = getFirebaseDb();
  await setDoc(
    doc(db, "users", uid, "resume_versions", version.id),
    stripUndefined(version)
  );
  return version;
}
