/** Signing in and out on this browser, and keeping it in step with the account. */
import { forgetDrawings, listStoredDrawings } from "@/games/ve-doan-tu/client/gallery/gallery-store";
import { api } from "./api";
import { withDrawingSync } from "./drawings";
import { displayName, isSyncKey, MAX_VALUE_CHARS, type Profile } from "./contracts";
import { drawingFingerprint, readState, writeState } from "./local-state";
import { planSync, type Values } from "./sync-plan";

const NAME_KEY = "kgt-player-name";
/** "full": everything went except drawings the account has no room for. */
export type SyncResult = "done" | "full" | "guest" | "expired" | "failed";

/** Lật Đật keeps one checkpoint key per unfinished run; only the newest one per level is ever read. */
function olderRuns(keys: string[]) {
  const newest = new Map<string, { key: string; at: number }>();
  const older = new Set<string>();
  for (const key of keys) {
    if (!key.startsWith("lat-dat:progress:1:")) continue;
    const level = key.slice(0, key.lastIndexOf(":"));
    let at = 0;
    try { at = Number(JSON.parse(localStorage.getItem(key) ?? "null")?.savedAt) || 0; } catch { /* Unreadable: oldest. */ }
    const best = newest.get(level);
    if (best && best.at >= at) older.add(key);
    else {
      if (best) older.add(best.key);
      newest.set(level, { key, at });
    }
  }
  return older;
}

function savedKeys(): Values {
  const keys = Object.keys(localStorage).filter(isSyncKey);
  const older = olderRuns(keys);
  const values: Values = {};
  for (const key of keys) {
    const value = older.has(key) ? null : localStorage.getItem(key);
    if (value !== null && value.length <= MAX_VALUE_CHARS) values[key] = value;
  }
  return values;
}

/** Game screens read the lobby name from here. */
const rememberName = (profile: Profile) => localStorage.setItem(NAME_KEY, displayName(profile));

/** The signed-in state, only while it still belongs to the same account. */
function stateOf(account: string) {
  const state = readState();
  return state?.profile.username === account ? state : null;
}

const signedOutStatus = (status: number) => status === 401 || status === 409;

async function syncData(account: string): Promise<SyncResult> {
  const answer = await api<{ entries: Values }>("data", { account });
  if (!answer.ok) return signedOutStatus(answer.status) ? "expired" : "failed";
  const state = stateOf(account);
  if (!state) return "guest";
  const remote = Object.fromEntries(Object.entries(answer.data.entries).filter(([key]) => isSyncKey(key)));
  const local = savedKeys();
  const plan = planSync(local, remote, state.base);
  if (Object.keys(plan.set).length || plan.remove.length) {
    const sent = await api("data", { method: "PUT", json: { set: plan.set, remove: plan.remove }, account });
    if (!sent.ok) return signedOutStatus(sent.status) ? "expired" : "failed";
  }
  // Signing out while the request was away must not put anything back.
  const latest = stateOf(account);
  if (!latest) return "guest";
  for (const [key, value] of Object.entries(plan.writeLocal)) localStorage.setItem(key, value);
  for (const key of plan.removeLocal) localStorage.removeItem(key);
  writeState({ ...latest, base: plan.base });
  return "done";
}

/** Drawings that could not be uploaded stay in the browser and are reported as failed. */
async function uploadDrawings(account: string): Promise<SyncResult> {
  let result: SyncResult = "done";
  const records = await listStoredDrawings();
  for (const record of records) {
    const state = stateOf(account);
    if (!state) return "guest";
    const mark = drawingFingerprint(record);
    if (state.drawings[record.id] === mark) continue;
    const sent = await api("drawings/" + encodeURIComponent(record.id), { method: "PUT", json: record, account });
    if (!sent.ok) {
      if (signedOutStatus(sent.status)) return "expired";
      if (sent.status !== 413) return "failed";
      result = "full";
      continue;
    }
    const latest = stateOf(account);
    if (latest) writeState({ ...latest, drawings: { ...latest.drawings, [record.id]: mark } });
  }
  return result;
}

let running: Promise<SyncResult> | null = null;

export function syncNow(): Promise<SyncResult> {
  running ??= (async () => {
    const account = readState()?.profile.username;
    if (!account) return "guest";
    const data = await syncData(account);
    return data === "done" ? withDrawingSync(() => uploadDrawings(account)) : data;
  })().catch((): SyncResult => "failed").finally(() => { running = null; });
  return running;
}

/** Removes the account's copies from this browser. The account keeps everything. */
async function clearBrowser() {
  // Signed-out first, so a sync in flight cannot read the removals as deletions.
  writeState(null);
  for (const key of Object.keys(localStorage).filter(isSyncKey)) localStorage.removeItem(key);
  localStorage.removeItem(NAME_KEY);
  await forgetDrawings();
}

export async function signedIn(profile: Profile) {
  await running;
  let state = readState();
  // Never carry one person's saves into another person's account.
  if (state && state.profile.username !== profile.username) {
    await clearBrowser();
    state = null;
  }
  writeState({ profile, base: state?.base ?? {}, drawings: state?.drawings ?? {} });
  rememberName(profile);
  return syncNow();
}

export function profileChanged(profile: Profile) {
  const state = readState();
  if (!state) return;
  writeState({ ...state, profile });
  rememberName(profile);
}

/** Clears the browser only after everything has reached the account, unless told to drop what cannot fit. */
export async function signOut(
  { dropUnsaved = false } = {},
): Promise<{ ok: true } | { ok: false; message: string; canDrop?: boolean }> {
  await running;
  const result = await syncNow();
  if (result === "failed")
    return { ok: false, message: "Còn dữ liệu chưa lưu được lên tài khoản nên chưa đăng xuất. Thử lại khi mạng ổn." };
  if (result === "full" && !dropUnsaved)
    return { ok: false, canDrop: true, message: "Có tranh quá lớn hoặc kho đã đầy nên chưa lưu được. Đăng xuất sẽ mất các tranh đó." };
  if (result === "expired") return { ok: false, message: "Phiên đã hết. Đăng nhập lại để lưu nốt dữ liệu." };
  const left = await api("logout", { method: "POST", json: {} });
  if (!left.ok && left.status !== 401) return { ok: false, message: left.message };
  await clearBrowser();
  return { ok: true };
}
