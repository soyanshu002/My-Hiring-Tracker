import type { AppDatabase } from "@/types/models";

const DB_NAME = "applyeasy-offline-v1";
const DB_VERSION = 1;
const STORE_SNAPSHOTS = "snapshots";
const STORE_PDFS = "pdfs";

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: "uid" });
      }
      if (!db.objectStoreNames.contains(STORE_PDFS)) {
        db.createObjectStore(STORE_PDFS, { keyPath: "filename" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

export async function writeCachedDatabase(
  uid: string,
  data: AppDatabase
): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, "readwrite");
      tx.objectStore(STORE_SNAPSHOTS).put({
        uid,
        data,
        cachedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal in private browsing / SSR
  }
}

export async function readCachedDatabase(
  uid: string
): Promise<AppDatabase | null> {
  try {
    const db = await openOfflineDb();
    const result = await new Promise<{ data?: AppDatabase } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_SNAPSHOTS, "readonly");
        const req = tx.objectStore(STORE_SNAPSHOTS).get(uid);
        req.onsuccess = () =>
          resolve(req.result as { data?: AppDatabase } | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    return result?.data ?? null;
  } catch {
    return null;
  }
}

export interface CachedPdfEntry {
  filename: string;
  applicationId: string;
  bytes: Uint8Array;
  cachedAt: string;
}

export async function cachePdfBlob(
  filename: string,
  applicationId: string,
  bytes: Uint8Array
): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PDFS, "readwrite");
      tx.objectStore(STORE_PDFS).put({
        filename,
        applicationId,
        bytes: new Uint8Array(bytes),
        cachedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function getCachedPdfBlob(
  filename: string
): Promise<CachedPdfEntry | null> {
  try {
    const db = await openOfflineDb();
    const result = await new Promise<CachedPdfEntry | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_PDFS, "readonly");
        const req = tx.objectStore(STORE_PDFS).get(filename);
        req.onsuccess = () =>
          resolve(req.result as CachedPdfEntry | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    return result ?? null;
  } catch {
    return null;
  }
}
