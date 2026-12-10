"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { setActiveGeminiTenant } from "@/lib/ai/client-ai";
import { computeDefaultFollowUpDate } from "@/lib/ai/jd-analyzer";
import {
  mergeProfileAndProjects,
  type ProfileMergeStats,
} from "@/lib/ai/resume-parser";
import {
  loadDatabase,
  removeApplication,
  removeProject,
  reorderProjects,
  saveOnboardingResult,
  saveProfile,
  seedUserInFirestore,
  upsertApplication,
  upsertJdAnalysis,
  upsertProject,
  upsertResumeVersion,
} from "@/lib/db/repository";
import {
  getFirebaseAuth,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import { writeCachedDatabase } from "@/lib/offline/idb-cache";
import type {
  AppDatabase,
  Application,
  ApplicationStatus,
  JdAnalysis,
  Profile,
  Project,
  ResumeVersion,
} from "@/types/models";

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  mode: "firebase" | "local";
}

interface AppContextValue {
  user: AppUser | null;
  authLoading: boolean;
  dataLoading: boolean;
  error: string | null;
  db: AppDatabase | null;
  firebaseEnabled: boolean;
  theme: "dark" | "light";
  toggleTheme: () => void;
  signInLocal: (customUser?: { uid: string; email: string; displayName: string }) => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshData: () => Promise<void>;
  updateProfile: (profile: Profile) => Promise<void>;
  completeOnboarding: (profile: Profile, projects: Project[]) => Promise<void>;
  mergeProfileFromResumes: (
    profile: Profile,
    projects: Project[]
  ) => Promise<ProfileMergeStats | null>;
  saveProject: (project: Project) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  moveProject: (projectId: string, direction: "up" | "down") => Promise<void>;
  saveApplication: (application: Application) => Promise<Application>;
  updateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    note?: string
  ) => Promise<void>;
  deleteApplication: (applicationId: string) => Promise<void>;
  saveJdAnalysis: (analysis: JdAnalysis) => Promise<JdAnalysis>;
  saveResumeVersion: (version: ResumeVersion) => Promise<ResumeVersion>;
  resetToSeedData: () => Promise<void>;
  clearError: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LOCAL_SESSION_KEY = "applyeasy_local_user";
const THEME_KEY = "applyeasy_theme_v2";

export const LOCAL_DEMO_USER: AppUser = {
  uid: "local-student",
  email: "sahoo.soyanshu002@gmail.com",
  displayName: "Soyanshu Sahoo",
  mode: "local",
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const firebaseEnabled = isFirebaseConfigured();

  const [user, setUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("light");

  const syncThemeMeta = useCallback((nextTheme: "dark" | "light") => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    document.documentElement.classList.toggle("light", nextTheme === "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", nextTheme === "light" ? "#ffffff" : "#09090b");
    }
  }, []);

  useEffect(() => {
    const saved =
      typeof window !== "undefined" ? localStorage.getItem(THEME_KEY) : null;
    const nextTheme = saved === "dark" ? "dark" : "light";
    setTheme(nextTheme);
    syncThemeMeta(nextTheme);
  }, [syncThemeMeta]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem(THEME_KEY, next);
      syncThemeMeta(next);
      return next;
    });
  }, [syncThemeMeta]);

  const fetchDb = useCallback(
    async (uid: string, meta?: { email?: string; displayName?: string }) => {
      setDataLoading(true);
      setError(null);
      try {
        const loaded = await loadDatabase(uid, meta);
        setDb(loaded);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setDataLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    setActiveGeminiTenant(user?.uid ?? null);
    if (user && db) {
      void writeCachedDatabase(user.uid, db);
    }
  }, [user, db]);

  useEffect(() => {
    if (!firebaseEnabled) {
      const rawSession = localStorage.getItem(LOCAL_SESSION_KEY);
      if (rawSession === "signed_out") {
        setUser(null);
      } else if (rawSession) {
        try {
          const parsed = JSON.parse(rawSession) as AppUser;
          setUser(parsed);
          void fetchDb(parsed.uid, {
            email: parsed.email,
            displayName: parsed.displayName,
          });
        } catch {
          localStorage.setItem(
            LOCAL_SESSION_KEY,
            JSON.stringify(LOCAL_DEMO_USER)
          );
          setUser(LOCAL_DEMO_USER);
          void fetchDb(LOCAL_DEMO_USER.uid);
        }
      } else {
        localStorage.setItem(
          LOCAL_SESSION_KEY,
          JSON.stringify(LOCAL_DEMO_USER)
        );
        setUser(LOCAL_DEMO_USER);
        void fetchDb(LOCAL_DEMO_USER.uid);
      }
      setAuthLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const mapped: AppUser = {
          uid: fbUser.uid,
          email: fbUser.email ?? "student@applyeasy.app",
          displayName: fbUser.displayName ?? "Student",
          mode: "firebase",
        };
        setUser(mapped);
        void fetchDb(mapped.uid, {
          email: mapped.email,
          displayName: mapped.displayName,
        });
      } else {
        setUser(null);
        setDb(null);
      }
      setAuthLoading(false);
    });

    return () => unsub();
  }, [firebaseEnabled, fetchDb]);

  const signInLocal = useCallback(
    (customUser?: { uid: string; email: string; displayName: string }) => {
      const nextUser: AppUser = customUser
        ? { ...customUser, mode: "local" }
        : LOCAL_DEMO_USER;
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
      void fetchDb(nextUser.uid, {
        email: nextUser.email,
        displayName: nextUser.displayName,
      });
    },
    [fetchDb]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!firebaseEnabled) {
        signInLocal();
        return;
      }
      setError(null);
      await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
    },
    [firebaseEnabled, signInLocal]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!firebaseEnabled) {
        signInLocal();
        return;
      }
      setError(null);
      await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
    },
    [firebaseEnabled, signInLocal]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!firebaseEnabled) {
      signInLocal();
      return;
    }
    setError(null);
    const provider = new GoogleAuthProvider();
    await signInWithPopup(getFirebaseAuth(), provider);
  }, [firebaseEnabled, signInLocal]);

  const signOut = useCallback(async () => {
    if (!firebaseEnabled) {
      localStorage.setItem(LOCAL_SESSION_KEY, "signed_out");
      setUser(null);
      setDb(null);
      return;
    }
    await firebaseSignOut(getFirebaseAuth());
  }, [firebaseEnabled]);

  const refreshData = useCallback(async () => {
    if (!user) return;
    await fetchDb(user.uid, {
      email: user.email,
      displayName: user.displayName,
    });
  }, [user, fetchDb]);

  const updateProfile = useCallback(
    async (profile: Profile) => {
      if (!user) return;
      const saved = await saveProfile(user.uid, profile);
      setDb((prev) => (prev ? { ...prev, profile: saved } : prev));
    },
    [user]
  );

  const completeOnboarding = useCallback(
    async (profile: Profile, projects: Project[]) => {
      if (!user) return;
      const res = await saveOnboardingResult(user.uid, profile, projects);
      setDb((prev) =>
        prev
          ? { ...prev, profile: res.profile, projects: res.projects }
          : prev
      );
    },
    [user]
  );

  const mergeProfileFromResumes = useCallback(
    async (
      incomingProfile: Profile,
      incomingProjects: Project[]
    ): Promise<ProfileMergeStats | null> => {
      if (!user || !db) return null;
      const merged = mergeProfileAndProjects(
        db.profile,
        db.projects,
        incomingProfile,
        incomingProjects
      );
      const res = await saveOnboardingResult(
        user.uid,
        merged.profile,
        merged.projects
      );
      setDb((prev) =>
        prev
          ? { ...prev, profile: res.profile, projects: res.projects }
          : prev
      );
      return merged.stats;
    },
    [user, db]
  );

  const saveProject = useCallback(
    async (project: Project) => {
      if (!user) return;
      const saved = await upsertProject(user.uid, project);
      setDb((prev) => {
        if (!prev) return prev;
        const exists = prev.projects.some((p) => p.id === saved.id);
        const nextProjects = exists
          ? prev.projects.map((p) => (p.id === saved.id ? saved : p))
          : [...prev.projects, saved];
        nextProjects.sort((a, b) => a.order - b.order);
        return { ...prev, projects: nextProjects };
      });
    },
    [user]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (!user) return;
      await removeProject(user.uid, projectId);
      setDb((prev) => {
        if (!prev) return prev;
        const nextProjects = prev.projects
          .filter((p) => p.id !== projectId)
          .map((p, idx) => ({ ...p, order: idx }));
        return { ...prev, projects: nextProjects };
      });
    },
    [user]
  );

  const moveProject = useCallback(
    async (projectId: string, direction: "up" | "down") => {
      if (!user || !db) return;
      const sorted = [...db.projects].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((p) => p.id === projectId);
      if (idx < 0) return;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= sorted.length) return;

      const copy = [...sorted];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);

      const reordered = await reorderProjects(user.uid, copy);
      setDb((prev) => (prev ? { ...prev, projects: reordered } : prev));
    },
    [user, db]
  );

  const saveApplication = useCallback(
    async (application: Application): Promise<Application> => {
      if (!user) throw new Error("Not signed in");
      const saved = await upsertApplication(user.uid, application);
      setDb((prev) => {
        if (!prev) return prev;
        const exists = prev.applications.some((a) => a.id === saved.id);
        const nextApps = exists
          ? prev.applications.map((a) => (a.id === saved.id ? saved : a))
          : [saved, ...prev.applications];
        return { ...prev, applications: nextApps };
      });
      return saved;
    },
    [user]
  );

  const updateApplicationStatus = useCallback(
    async (
      applicationId: string,
      status: ApplicationStatus,
      note?: string
    ) => {
      if (!user || !db) return;
      const existing = db.applications.find((a) => a.id === applicationId);
      if (!existing) return;

      const nowIso = new Date().toISOString();
      const todayDate = nowIso.slice(0, 10);
      const isApplying = status === "Applied";

      const nextApp: Application = {
        ...existing,
        status,
        dateApplied: isApplying
          ? existing.dateApplied ?? todayDate
          : existing.dateApplied,
        followUpDate: isApplying
          ? existing.followUpDate ?? computeDefaultFollowUpDate(nowIso)
          : existing.followUpDate,
        statusHistory: [
          ...existing.statusHistory,
          { status, changedAt: nowIso, note },
        ],
        updatedAt: nowIso,
      };

      await saveApplication(nextApp);
    },
    [user, db, saveApplication]
  );

  const deleteApplication = useCallback(
    async (applicationId: string) => {
      if (!user) return;
      await removeApplication(user.uid, applicationId);
      setDb((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          applications: prev.applications.filter((a) => a.id !== applicationId),
          jdAnalyses: prev.jdAnalyses.filter(
            (j) => j.applicationId !== applicationId
          ),
          resumeVersions: prev.resumeVersions.filter(
            (r) => r.applicationId !== applicationId
          ),
        };
      });
    },
    [user]
  );

  const saveJdAnalysis = useCallback(
    async (analysis: JdAnalysis): Promise<JdAnalysis> => {
      if (!user) throw new Error("Not signed in");
      const saved = await upsertJdAnalysis(user.uid, analysis);
      setDb((prev) => {
        if (!prev) return prev;
        const exists = prev.jdAnalyses.some((j) => j.id === saved.id);
        const nextAnalyses = exists
          ? prev.jdAnalyses.map((j) => (j.id === saved.id ? saved : j))
          : [saved, ...prev.jdAnalyses];
        return { ...prev, jdAnalyses: nextAnalyses };
      });
      return saved;
    },
    [user]
  );

  const saveResumeVersion = useCallback(
    async (version: ResumeVersion): Promise<ResumeVersion> => {
      if (!user) throw new Error("Not signed in");
      const saved = await upsertResumeVersion(user.uid, version);
      setDb((prev) => {
        if (!prev) return prev;
        const exists = prev.resumeVersions.some((r) => r.id === saved.id);
        const nextVersions = exists
          ? prev.resumeVersions.map((r) => (r.id === saved.id ? saved : r))
          : [saved, ...prev.resumeVersions];
        return { ...prev, resumeVersions: nextVersions };
      });
      return saved;
    },
    [user]
  );

  const resetToSeedData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      await seedUserInFirestore(user.uid);
      await fetchDb(user.uid, {
        email: user.email,
        displayName: user.displayName,
      });
    } finally {
      setDataLoading(false);
    }
  }, [user, fetchDb]);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        dataLoading,
        error,
        db,
        firebaseEnabled,
        theme,
        toggleTheme,
        signInLocal,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        refreshData,
        updateProfile,
        completeOnboarding,
        mergeProfileFromResumes,
        saveProject,
        deleteProject,
        moveProject,
        saveApplication,
        updateApplicationStatus,
        deleteApplication,
        saveJdAnalysis,
        saveResumeVersion,
        resetToSeedData,
        clearError,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
