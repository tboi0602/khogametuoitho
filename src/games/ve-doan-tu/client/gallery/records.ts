import type { Op } from "../../logic/canvas-ops";
import type { GameMode } from "../../logic/types";

export const IDLE_LIMIT_MS = 3 * 24 * 60 * 60 * 1000;
/** Keeps daily players from filling the disk; the oldest drawings go first. */
export const MAX_RECORDS = 300;

export type DrawingRecord = {
  id: string;
  matchId: string;
  /** Position inside the match. */
  order: number;
  mode: GameMode;
  /** Round number, or notebook number in relay mode. */
  group: number;
  groupLabel: string;
  word: string;
  drawer: string;
  /** Relay only: what the next player saw in it. */
  guess?: string;
  ops: readonly Op[];
  /** Stitch only: every part from top to bottom; `ops` is empty. */
  partHeight?: number;
  parts?: readonly (readonly Op[])[];
  savedAt: number;
};

export type MatchGroup = {
  matchId: string;
  mode: GameMode;
  startedAt: number;
  groups: { key: number; label: string; drawings: DrawingRecord[] }[];
};

/** Everything goes after three days without playing; otherwise only the overflow. */
export function expiredIds(records: readonly Pick<DrawingRecord, "id" | "savedAt">[], now: number): string[] {
  const newest = records.reduce((max, r) => Math.max(max, r.savedAt), 0);
  if (now - newest > IDLE_LIMIT_MS) return records.map((r) => r.id);
  return [...records].sort((a, b) => b.savedAt - a.savedAt).slice(MAX_RECORDS).map((r) => r.id);
}

/** Newest match first; rounds and drawings in playing order. */
export function groupByMatch(records: readonly DrawingRecord[]): MatchGroup[] {
  const matches = new Map<string, MatchGroup>();
  for (const record of [...records].sort((a, b) => a.group - b.group || a.order - b.order)) {
    let match = matches.get(record.matchId);
    if (!match) {
      match = { matchId: record.matchId, mode: record.mode, startedAt: record.savedAt, groups: [] };
      matches.set(record.matchId, match);
    }
    match.startedAt = Math.min(match.startedAt, record.savedAt);
    let group = match.groups.at(-1);
    if (group?.key !== record.group) {
      group = { key: record.group, label: record.groupLabel, drawings: [] };
      match.groups.push(group);
    }
    group.drawings.push(record);
  }
  return [...matches.values()].sort((a, b) => b.startedAt - a.startedAt);
}
