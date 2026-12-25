import { safeToForget } from "@/core/account/local-state";
import { expiredIds, type DrawingRecord } from "./records";

const DB_NAME = "kgt-ve-doan-tu";
const STORE = "drawings";

// Also the fallback when IndexedDB is unavailable (private browsing, full disk).
const session = new Map<string, DrawingRecord>();
// Loaded from the signed-in account to look at; never written back to the browser.
const fromAccount = new Map<string, DrawingRecord>();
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

/** What this browser holds. */
export async function listStoredDrawings(): Promise<DrawingRecord[]> {
  const stored = await run<DrawingRecord[]>("readonly", (store) => store.getAll()).catch(() => undefined);
  const all = new Map((stored ?? []).map((record) => [record.id, record]));
  for (const [id, record] of session) all.set(id, record);
  return [...all.values()];
}

export async function listDrawings(): Promise<DrawingRecord[]> {
  const local = await listStoredDrawings();
  return [...new Map([...fromAccount, ...local.map((record) => [record.id, record] as const)]).values()];
}

export function showAccountDrawings(records: readonly DrawingRecord[]): void {
  for (const record of records) fromAccount.set(record.id, record);
  listeners.forEach((notify) => notify());
}

/** On sign-out: the account keeps them, this browser does not. */
export async function forgetDrawings(): Promise<void> {
  session.clear();
  fromAccount.clear();
  await run("readwrite", (store) => { store.clear(); }).catch(() => {});
  listeners.forEach((notify) => notify());
}

/** A page cannot delete data while closed, so expiry is checked on each visit. */
export async function pruneGallery(now = Date.now()): Promise<void> {
  const local = await listStoredDrawings();
  const due = new Set(expiredIds(local, now));
  const expired = local.filter((record) => due.has(record.id) && safeToForget(record)).map((record) => record.id);
  if (!expired.length) return;
  for (const id of expired) session.delete(id);
  await run("readwrite", (store) => { for (const id of expired) store.delete(id); }).catch(() => {});
  listeners.forEach((notify) => notify());
}

export function subscribeGallery(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}
