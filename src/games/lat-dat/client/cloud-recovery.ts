import { gateId } from "../logic/levels/cloud-relays";
import type { CloudSave, View } from "../logic/rules";
const key = "lat-dat:interruption:v2";
let active: CloudSave | undefined;
let lost: CloudSave | undefined;
export function readInterruption(revision: number) {
  try {
    const raw = lost ?? JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (raw?.revision === revision && typeof raw.run === "string" && raw.members && typeof raw.members === "object")
      return raw as CloudSave;
  } catch {
    /* missing session data */
  }
}
export function clearInterruption() {
  active = undefined;
  lost = undefined;
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* in memory */
  }
}
export function rememberCrew(run: string, view: View) {
  if (view.phase === "done") {
    clearInterruption();
    return;
  }
  if (active?.run !== run) {
    clearInterruption();
    active = { revision: view.revision, run, members: {} };
  }
  active.secrets = view.secrets ?? 0;
  active.unlocked = 0;
  for (let i = 0; i < 4; i++) if (view.latches?.[gateId(i)]?.locked) active.unlocked |= 1 << i;
  for (const r of view.racers)
    if (r.flag !== undefined) active.members[r.id] = { flag: r.flag, visited: r.visited ?? 1, fin: r.fin };
}
export function interrupted() {
  if (!active) return;
  lost = active;
  try {
    sessionStorage.setItem(key, JSON.stringify(active));
  } catch {
    /* in memory */
  }
  active = undefined;
}
