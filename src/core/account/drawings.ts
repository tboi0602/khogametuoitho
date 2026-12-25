/** Serialize gallery transfers and manual deletions with background uploads. */
import {
  dropMissingAccountCopies, listDrawings, listStoredDrawings, removeDrawings, showAccountDrawings,
} from "@/games/ve-doan-tu/client/gallery/gallery-store";
import type { DrawingRecord } from "@/games/ve-doan-tu/client/gallery/records";
import { api } from "./api";
import { readState, safeToForget, writeState } from "./local-state";

const SHOWN = 300;
const AT_ONCE = 6;

// An upload or download that finishes after a deletion could restore the drawing.
let queue = Promise.resolve();
export function withDrawingSync<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.then(() => {}, () => {});
  return result;
}

export function deleteDrawings(account: string | undefined, id: string | null) {
  return withDrawingSync(async () => {
    const ids = id === null ? (await listDrawings()).map(record => record.id) : [id];
    const changed = () => readState()?.profile.username !== account;
    if (changed()) throw new Error("Tài khoản đã thay đổi. Hãy mở lại kho tranh.");
    if (account) {
      const path = id === null ? "drawings" : "drawings/" + encodeURIComponent(id);
      const answer = await api(path, { method: "DELETE", account });
      if (!answer.ok) throw new Error(answer.message);
      if (changed()) return;
    }
    await removeDrawings(ids);
    const state = readState();
    if (state && state.profile.username === account) {
      const drawings = { ...state.drawings };
      if (id !== null) delete drawings[id];
      writeState({ ...state, drawings: id === null ? {} : drawings });
    }
  });
}

const isRecord = (value: unknown): value is DrawingRecord => {
  const record = value as DrawingRecord | null;
  return typeof record?.id === "string" && typeof record.matchId === "string" && Array.isArray(record.ops);
};

/** Returns false when some drawings could not be loaded. */
export function loadAccountDrawings() {
  return withDrawingSync(loadDrawings);
}

async function loadDrawings(): Promise<boolean> {
  const account = readState()?.profile.username;
  if (!account) return true;
  const list = await api<{ drawings: { id: string }[] }>("drawings", { account });
  if (!list.ok) return false;
  if (readState()?.profile.username !== account) return false;
  const local = await listStoredDrawings();
  if (readState()?.profile.username !== account) return false;
  // Only remove exact synced copies deleted elsewhere. Never discard unsent edits.
  const remote = new Set(list.data.drawings.map(item => item.id));
  const here = new Set(local.map(record => record.id));
  dropMissingAccountCopies(remote);
  const gone = local.filter(record => !remote.has(record.id) && safeToForget(record));
  if (gone.length) await removeDrawings(gone.map(record => record.id));
  const missing = list.data.drawings.slice(0, SHOWN).filter(({ id }) => !here.has(id));
  let complete = true;
  for (let i = 0; i < missing.length; i += AT_ONCE) {
    const batch = await Promise.all(missing.slice(i, i + AT_ONCE)
      .map(({ id }) => api<DrawingRecord>("drawings/" + encodeURIComponent(id), { account })));
    const records = batch.flatMap((answer) => (answer.ok && isRecord(answer.data) ? [answer.data] : []));
    if (records.length < batch.length) complete = false;
    if (readState()?.profile.username !== account) return false;
    showAccountDrawings(records);
  }
  return complete;
}
