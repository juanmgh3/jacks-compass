import { type OverpassResult } from "./overpass";

const DB_NAME = "jacks-compass-overpass";
const DB_VERSION = 1;
const STORE_NAME = "responses";

const CACHE_TTL_OK_MS = 7 * 24 * 60 * 60 * 1000;
const EMPTY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export type CachedPayload = { result: OverpassResult; storedAt: number };

let dbPromise: Promise<IDBDatabase | null> | undefined;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function ttlForStatus(status: OverpassResult["status"]): number | null {
  switch (status) {
    case "ok":
      return CACHE_TTL_OK_MS;
    case "no-results-in-range":
      return EMPTY_CACHE_TTL_MS;
    case "connection-error":
    // A rate limit is a temporary refusal, not an answer about this place —
    // caching it would keep serving "wait" long after the slot freed up.
    case "rate-limited":
      return null;
  }
}

export async function cacheGet(key: string): Promise<CachedPayload | null> {
  const db = await openDb();
  if (!db) return null;
  const payload = await new Promise<CachedPayload | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const value = req.result as CachedPayload | undefined;
        resolve(value ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  if (!payload) return null;
  const ttl = ttlForStatus(payload.result.status);
  if (ttl === null) return null;
  if (Date.now() - payload.storedAt > ttl) return null;
  return payload;
}

export async function cacheSet(
  key: string,
  result: OverpassResult,
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const payload: CachedPayload = { result, storedAt: Date.now() };
      const req = store.put(payload, key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
