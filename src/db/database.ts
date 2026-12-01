import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { AnalysisResult, AppSettings, Preset, ProfileLike, Project, Recording, TrackMeta, TrainingSession } from "../types/db";

export interface BearDB extends DBSchema {
  profiles: { key: string; value: ProfileLike };
  projects: { key: string; value: Project };
  tracks: { key: string; value: TrackMeta };
  recordings: { key: string; value: Recording };
  presets: { key: string; value: Preset };
  sessions: { key: string; value: TrainingSession };
  analysis: { key: string; value: AnalysisResult };
  settings: { key: string; value: AppSettings & { id: string } };
  blobs: { key: string; value: { id: string; data: Blob } };
}

const DB_NAME = "bearafinitepro";
const DB_VERSION = 1;
const STORES = ["profiles", "projects", "tracks", "recordings", "presets", "sessions", "analysis", "settings", "blobs"] as const;
type StoreName = (typeof STORES)[number];

let databasePromise: Promise<IDBPDatabase<BearDB>> | null = null;

export function openDatabase(): Promise<IDBPDatabase<BearDB>> {
  if (!databasePromise) {
    databasePromise = openDB<BearDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const store of STORES) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: "id" });
        }
      },
      blocked() { databasePromise = null; },
      terminated() { databasePromise = null; },
    });
  }
  return databasePromise;
}

export async function putItem<T extends keyof BearDB>(store: T, value: BearDB[T]["value"]): Promise<void> {
  const db = await openDatabase();
  await db.put(store as StoreName, value as never);
}

export async function getItem<T extends keyof BearDB>(store: T, id: string): Promise<BearDB[T]["value"] | undefined> {
  const db = await openDatabase();
  return db.get(store as StoreName, id) as Promise<BearDB[T]["value"] | undefined>;
}

export async function getAllItems<T extends keyof BearDB>(store: T): Promise<BearDB[T]["value"][]> {
  const db = await openDatabase();
  return db.getAll(store as StoreName) as Promise<BearDB[T]["value"][]>;
}

export async function deleteItem<T extends keyof BearDB>(store: T, id: string): Promise<void> {
  const db = await openDatabase();
  await db.delete(store as StoreName, id);
}

export async function clearStore<T extends keyof BearDB>(store: T): Promise<void> {
  const db = await openDatabase();
  await db.clear(store as StoreName);
}

export async function saveBlob(id: string, data: Blob): Promise<void> {
  await putItem("blobs", { id, data });
}

export async function loadBlob(id: string): Promise<Blob | null> {
  const entry = await getItem("blobs", id);
  return entry?.data ?? null;
}

export async function deleteBlob(id: string): Promise<void> {
  await deleteItem("blobs", id);
}

export async function clearAllData(): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(STORES, "readwrite");
  await Promise.all(STORES.map((name: StoreName) => transaction.objectStore(name).clear()));
  await transaction.done;
}

export async function storageUsage(): Promise<{ usage: number; quota: number }> {
  if (typeof navigator.storage?.estimate !== "function") return { usage: 0, quota: 0 };
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
}
