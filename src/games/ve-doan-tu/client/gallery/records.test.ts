import { expect, it } from "vitest";
import { expiredIds, groupByMatch, IDLE_LIMIT_MS, MAX_RECORDS, type DrawingRecord } from "./records";

const record = (matchId: string, order: number, group: number, savedAt: number): DrawingRecord => ({
  id: `${matchId}:${order}`, matchId, order, group, savedAt, mode: "classic",
  groupLabel: `Vòng ${group}`, word: "mèo", drawer: "Lan", ops: [["c"]],
});

it("keeps every drawing while the player returns within three days", () => {
  const old = record("a", 1, 1, 0);
  const recent = record("b", 1, 1, IDLE_LIMIT_MS);
  expect(expiredIds([old, recent], IDLE_LIMIT_MS * 2)).toEqual([]);
  expect(expiredIds([old, recent], IDLE_LIMIT_MS * 2 + 1)).toEqual(["a:1", "b:1"]);
});

it("drops the oldest drawings beyond the cap", () => {
  const many = Array.from({ length: MAX_RECORDS + 2 }, (_, i) => record("a", i, 1, i));
  expect(expiredIds(many, 1000).sort()).toEqual(["a:0", "a:1"]);
});

it("keeps earlier rounds next to the current one, newest match first", () => {
  const groups = groupByMatch([record("new", 3, 2, 53), record("old", 1, 1, 1), record("new", 2, 1, 52), record("new", 1, 1, 51)]);
  expect(groups.map((m) => m.matchId)).toEqual(["new", "old"]);
  expect(groups[0].groups.map((g) => [g.label, g.drawings.map((d) => d.order)])).toEqual([["Vòng 1", [1, 2]], ["Vòng 2", [3]]]);
});
