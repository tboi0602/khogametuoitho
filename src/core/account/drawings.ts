/** Brings drawings the browser no longer holds back from the account, for viewing only. */
import { listStoredDrawings, showAccountDrawings } from "@/games/ve-doan-tu/client/gallery/gallery-store";
import type { DrawingRecord } from "@/games/ve-doan-tu/client/gallery/records";
import { api } from "./api";
import { readState } from "./local-state";

const SHOWN = 300;
const AT_ONCE = 6;

const isRecord = (value: unknown): value is DrawingRecord => {
  const record = value as DrawingRecord | null;
  return typeof record?.id === "string" && typeof record.matchId === "string" && Array.isArray(record.ops);
};

/** Returns false when some drawings could not be loaded. */
export async function loadAccountDrawings(): Promise<boolean> {
  const account = readState()?.profile.username;
  if (!account) return true;
  const list = await api<{ drawings: { id: string }[] }>("drawings", { account });
  if (!list.ok) return false;
  const here = new Set((await listStoredDrawings()).map((record) => record.id));
  const missing = list.data.drawings.slice(0, SHOWN).filter(({ id }) => !here.has(id));
  let complete = true;
  for (let i = 0; i < missing.length; i += AT_ONCE) {
    const batch = await Promise.all(missing.slice(i, i + AT_ONCE)
      .map(({ id }) => api<DrawingRecord>("drawings/" + encodeURIComponent(id), { account })));
    const records = batch.flatMap((answer) => (answer.ok && isRecord(answer.data) ? [answer.data] : []));
    if (records.length < batch.length) complete = false;
    showAccountDrawings(records);
  }
  return complete;
}
