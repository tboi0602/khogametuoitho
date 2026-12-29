import { describe, expect, it } from "vitest";
import { assignLines, seededRandom } from "./assign";
import { normalizePack, packProblems } from "./pack";
import { allRecorded, longTiengRules as rules } from "./rules";
import { linesFromSegments } from "./transcript";
import type { DubLine, DubPack } from "./types";

const players = (n: number) => Array.from({ length: n }, (_, seat) => ({ id: "p" + seat, name: "Bạn " + seat, seat }));
const KEY = "dub/2026122801/abcdefghijklmnopqrstuvwx/video.mp4";
const line = (id: string, start: number, role: string): DubLine => ({ id, start, end: start + 1.5, text: "hi " + id, vi: "chào " + id, role });

function pack(roles: number, lines: number): DubPack {
  const r = Array.from({ length: roles }, (_, i) => ({ id: "r" + i, name: "Vai " + i }));
  return { video: { key: KEY, duration: 100, width: 1280, height: 720 }, language: "en", roles: r,
    lines: Array.from({ length: lines }, (_, i) => line("l" + i, i * 2, "r" + (i % roles))) };
}

describe("assignLines", () => {
  it("gives every role a player when there are more roles than players", () => {
    for (let seed = 0; seed < 40; seed++) {
      const p = pack(5, 10);
      const { assignment, roleOwners } = assignLines(p.lines, p.roles, ["a", "b"], seededRandom(seed));
      expect(Object.keys(roleOwners).sort()).toEqual(["r0", "r1", "r2", "r3", "r4"]);
      expect(new Set(Object.values(assignment))).toEqual(new Set(["a", "b"]));
      for (const l of p.lines) expect(roleOwners[l.role]).toContain(assignment[l.id]);
    }
  });
  it("splits a role's lines among players when there are fewer roles", () => {
    for (let seed = 0; seed < 40; seed++) {
      const p = pack(1, 9);
      const { assignment, roleOwners } = assignLines(p.lines, p.roles, ["a", "b", "c"], seededRandom(seed));
      expect(roleOwners.r0.sort()).toEqual(["a", "b", "c"]);
      const counts = ["a", "b", "c"].map(id => Object.values(assignment).filter(x => x === id).length);
      expect(counts).toEqual([3, 3, 3]);
    }
  });
  it("skips roles without lines and never leaves a line without a player", () => {
    const p = pack(3, 6);
    p.roles.push({ id: "empty", name: "Không nói" });
    const { assignment, roleOwners } = assignLines(p.lines, p.roles, ["a", "b", "c", "d"], seededRandom(3));
    expect(roleOwners.empty).toBeUndefined();
    expect(p.lines.every(l => assignment[l.id])).toBe(true);
    expect(new Set(Object.values(assignment)).size).toBe(4);
  });
});

describe("normalizePack", () => {
  it("sorts lines, clamps them to the clip and moves unknown roles to the first", () => {
    const raw = pack(2, 3);
    raw.lines[0] = { ...raw.lines[0], start: 99.5, end: 140, role: "ghost" };
    const result = normalizePack(raw)!;
    expect(result.lines.at(-1)).toMatchObject({ start: 99.5, end: 100, role: "r0" });
    expect(result.lines.map(l => l.start)).toEqual([2, 4, 99.5]);
  });
  it("refuses keys the Worker did not make", () => {
    expect(normalizePack({ ...pack(1, 1), video: { key: "../secret", duration: 10, width: 10, height: 10 } })).toBeNull();
    expect(normalizePack({ ...pack(1, 1), video: { key: KEY, duration: 400, width: 1280, height: 720 } })).toBeNull();
  });
  it("keeps a music track only when it sits next to its own video", () => {
    const music = KEY.replace(/video\.\w+$/, "music-abc123.mp3");
    const video = pack(1, 1).video!;
    expect(normalizePack({ ...pack(1, 1), video: { ...video, music } })!.video!.music).toBe(music);
    const other = music.replace(/\/[a-z0-9]{24}\//, "/" + "b".repeat(24) + "/");
    expect(normalizePack({ ...pack(1, 1), video: { ...video, music: other } })!.video!.music).toBeUndefined();
  });
  it("lists what stops the host from starting", () => {
    const p = pack(1, 2);
    expect(packProblems(p, 3)).toEqual(["Cần ít nhất 3 câu để ai cũng có phần."]);
    // Lines may overlap: several people can talk at once.
    p.lines[1].start = 0.5;
    expect(packProblems(p, 2)).toEqual([]);
  });
});

describe("rules", () => {
  const start = (n = 3) => {
    const state = rules.create({ matchId: "m", players: players(n), settings: { hostId: "p0" }, random: () => 0.4 });
    expect(rules.apply(state, "p0", { type: "pack", pack: normalizePack(pack(2, 6))! }, 0)).toBe(true);
    expect(rules.apply(state, "p0", { type: "start" }, 0)).toBe(true);
    return state;
  };
  it("only lets the host edit and start", () => {
    const state = rules.create({ matchId: "m", players: players(2), settings: { hostId: "p1" }, random: () => 0 });
    expect(rules.apply(state, "p0", { type: "pack", pack: pack(1, 2) }, 0)).toBe(false);
    expect(rules.apply(state, "p1", { type: "pack", pack: pack(1, 2) }, 0)).toBe(true);
    expect(rules.apply(state, "p0", { type: "start" }, 0)).toBe(false);
  });
  it("accepts a take only from the player the line was dealt to, and counts re-records", () => {
    const state = start();
    const [lineId, owner] = Object.entries(state.assignment)[0];
    const other = state.players.find(p => p.id !== owner)!.id;
    const take = { type: "take" as const, lineId, key: `dub/2026122801/abcdefghijklmnopqrstuvwx/take-${lineId}-1.webm`, offset: -0.4, duration: 2 };
    expect(rules.apply(state, other, take, 0)).toBe(false);
    expect(rules.apply(state, owner, take, 0)).toBe(true);
    expect(rules.apply(state, owner, take, 0)).toBe(true);
    expect(state.takes[lineId].version).toBe(2);
  });
  it("finishes only when every line is recorded, and hands a leaver's lines on", () => {
    const state = start(3);
    expect(rules.apply(state, "p0", { type: "finish" }, 0)).toBe(false);
    const leaver = Object.values(state.assignment).find(id => id !== "p0")!;
    expect(rules.apply(state, "p0", { type: "drop", playerId: leaver }, 0)).toBe(true);
    expect(Object.values(state.assignment)).not.toContain(leaver);
    for (const [lineId, owner] of Object.entries(state.assignment))
      rules.apply(state, owner, { type: "take", lineId, key: `dub/2026122801/abcdefghijklmnopqrstuvwx/take-${lineId}-1.webm`, offset: 0, duration: 1 }, 0);
    expect(allRecorded(state)).toBe(true);
    expect(rules.apply(state, "p0", { type: "finish" }, 0)).toBe(true);
    expect(rules.getResult(state)?.outcome).toBe("completed");
    // Only the host drives the shared playback, and everyone gets a new counter to follow.
    const guest = state.players.find(p => p.id !== "p0")!.id;
    expect(rules.parseAction({ type: "show", playing: true, at: 3.25, big: true })).toEqual({ type: "show", playing: true, at: 3.25, big: true });
    expect(rules.parseAction({ type: "show", playing: true, at: -1, big: false })).toBeNull();
    expect(rules.apply(state, guest, { type: "show", playing: true, at: 1, big: false }, 0)).toBe(false);
    const seq = state.show.seq;
    expect(rules.apply(state, "p0", { type: "show", playing: true, at: 3.25, big: true }, 0)).toBe(true);
    expect(state.show).toEqual({ playing: true, at: 3.25, big: true, seq: seq + 1 });
    expect(rules.apply(state, "p0", { type: "again" }, 0)).toBe(true);
    expect(state.show).toMatchObject({ playing: false, big: false });
    expect(state).toMatchObject({ phase: "pack", takes: {}, round: 2 });
    expect(state.lines).toHaveLength(6);
  });
  it("does not send the seed to players", () => {
    expect(rules.getPlayerView(start(), "p1")).not.toHaveProperty("seed");
  });
});

describe("linesFromSegments", () => {
  it("cuts long speech at the longest pause and keeps lines apart", () => {
    const words = ["one", "two", "three", "four", "five", "six"].map((word, i) => ({ word, start: i * 1.4 + (i >= 3 ? 1 : 0), end: i * 1.4 + 1 + (i >= 3 ? 1 : 0) }));
    const lines = linesFromSegments([
      { start: 0, end: 9, text: "one two three four five six", words },
      { start: 8.5, end: 10, text: "overlap" },
      { start: 11, end: 11.05, text: "uh" },
      { start: 12, end: 13, text: "   " },
    ], 60, "r0");
    expect(lines.map(l => l.text)).toEqual(["one two three", "four five six", "overlap", "uh"]);
    for (let i = 1; i < lines.length; i++) expect(lines[i].start).toBeGreaterThanOrEqual(lines[i - 1].end);
  });
});

describe("roles given by hand", () => {
  it("keeps the host's picks and deals the other roles to players left without one", () => {
    for (let seed = 0; seed < 30; seed++) {
      const p = pack(4, 8);
      const { assignment, roleOwners } = assignLines(p.lines, p.roles, ["a", "b", "c"], seededRandom(seed), { r0: "a", r1: "a" });
      expect(roleOwners.r0).toEqual(["a"]);
      expect(roleOwners.r1).toEqual(["a"]);
      expect(new Set([...roleOwners.r2, ...roleOwners.r3])).toEqual(new Set(["b", "c"]));
      for (const l of p.lines) expect(roleOwners[l.role]).toContain(assignment[l.id]);
    }
  });
  it("may leave a player without a line when the host gave every role out", () => {
    const state = rules.create({ matchId: "m", players: players(3), settings: { hostId: "p0" }, random: () => 0.4 });
    expect(rules.apply(state, "p0", { type: "pack", pack: normalizePack(pack(2, 2))! }, 0)).toBe(true);
    // Two lines for three players: random dealing would leave someone out, so it is refused.
    expect(rules.apply(state, "p0", { type: "start" }, 0)).toBe(false);
    expect(rules.apply(state, "p1", { type: "picks", picks: { r0: "p1" } }, 0)).toBe(false);
    expect(rules.apply(state, "p0", { type: "picks", picks: { r0: "p1", r1: "p2", r9: "nobody" } }, 0)).toBe(true);
    expect(state.picks).toEqual({ r0: "p1", r1: "p2" });
    expect(rules.apply(state, "p0", { type: "start" }, 0)).toBe(true);
    expect(state.roleOwners).toEqual({ r0: ["p1"], r1: ["p2"] });
    expect(rules.apply(state, "p0", { type: "newClip" }, 0)).toBe(true);
    expect(state.picks).toEqual({});
  });
  it("checks the picks and the host's clip cards sent by the host", () => {
    expect(rules.parseAction({ type: "picks", picks: { "bad id!": "p1" } })).toBeNull();
    expect(rules.parseAction({ type: "picks", picks: { r0: 5 } })).toBeNull();
    const thumb = "/api/dub/thumb/0123456789abcdef0123/abcdefghijkl.jpg";
    const shelf = rules.parseAction({ type: "shelf", shelf: { picking: "abcdefghijkl", clips: [
      { id: "abcdefghijkl", title: "  Doraemon  ", duration: 67, lines: 22, roles: ["Nobita", "Doraemon"], thumb },
      { id: "zzzzzzzzzzzz", title: "Khác", duration: 12, lines: 3, roles: [], thumb: "https://evil.example/x.jpg" },
    ] } });
    expect(shelf).toEqual({ type: "shelf", shelf: { picking: "abcdefghijkl", clips: [
      { id: "abcdefghijkl", title: "Doraemon", duration: 67, lines: 22, roles: ["Nobita", "Doraemon"], thumb },
      { id: "zzzzzzzzzzzz", title: "Khác", duration: 12, lines: 3, roles: [], thumb: null },
    ] } });
    expect(rules.parseAction({ type: "shelf", shelf: { picking: "", clips: [{ id: "x", title: "", duration: 1, lines: 1, roles: [], thumb: null }] } })).toBeNull();
    const state = rules.create({ matchId: "m", players: players(2), settings: { hostId: "p0" }, random: () => 0.4 });
    expect(rules.apply(state, "p1", shelf!, 0)).toBe(false);
    expect(rules.apply(state, "p0", shelf!, 0)).toBe(true);
    expect(rules.getPlayerView(state, "p1").shelf.clips).toHaveLength(2);
  });
});

describe("permissions asked up front", () => {
  it("lets every player say whether their microphone is allowed", () => {
    const state = rules.create({ matchId: "m", players: players(2), settings: { hostId: "p0" }, random: () => 0.4 });
    expect(rules.parseAction({ type: "ready", mic: "yes" })).toBeNull();
    expect(rules.apply(state, "p1", { type: "ready", mic: true }, 0)).toBe(true);
    expect(rules.apply(state, "p1", { type: "ready", mic: true }, 0)).toBe(false);
    expect(rules.apply(state, "stranger", { type: "ready", mic: true }, 0)).toBe(false);
    expect(rules.getPlayerView(state, "p0").ready).toEqual({ p1: true });
  });
});
