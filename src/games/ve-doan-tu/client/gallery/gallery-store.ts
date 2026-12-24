import { expiredIds, type DrawingRecord } from "./records";

const DB_NAME = "kgt-ve-doan-tu";
const STORE = "drawings";

// Also the fallback when IndexedDB is unavailable (private browsing, full disk).
const session = new Map<string, DrawingRecord>();
const listeners = new Set<() => void>();
let database: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((cause) => {
    database = undefined;
    throw cause;
  });
  return database;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** Safe to call for every snapshot: unchanged drawings are not written again. */
export function saveDrawing(input: Omit<DrawingRecord, "id" | "savedAt">): void {
  const id = `${input.matchId}:${input.order}`;
  const known = session.get(id);
  if (known && known.ops.length === input.ops.length && known.word === input.word && known.guess === input.guess) return;
  const record: DrawingRecord = { ...input, id, savedAt: known?.savedAt ?? Date.now() };
  session.set(id, record);
  listeners.forEach((notify) => notify());
  void run("readwrite", (store) => { store.put(record); }).catch(() => { /* Kept for this visit. */ });
}

export async function listDrawings(): Promise<DrawingRecord[]> {
  const stored = await run<DrawingRecord[]>("readonly", (store) => store.getAll()).catch(() => undefined);
  const all = new Map((stored ?? []).map((record) => [record.id, record]));
  for (const [id, record] of session) all.set(id, record);
  return [...all.values()];
}

/** A page cannot delete data while closed, so expiry is checked on each visit. */
export async function pruneGallery(now = Date.now()): Promise<void> {
  const expired = expiredIds(await listDrawings(), now);
  if (!expired.length) return;
  for (const id of expired) session.delete(id);
  await run("readwrite", (store) => { for (const id of expired) store.delete(id); }).catch(() => {});
  listeners.forEach((notify) => notify());
}

export function subscribeGallery(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}
