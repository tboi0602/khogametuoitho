import { describe, expect, it } from "vitest";
import type { Op } from "../canvas-ops";
import { DEFAULT_RULES } from "../settings";
import { AWAY_MS } from "./phases";
import { chainFor } from "./rotation";
import { relayRules } from "./rules";
import type { RulesConfig } from "../types";
import type { RelayAction, RelayState } from "./types";

const POOL = ["con mèo", "xe đạp", "phở bò", "mặt trời", "quả táo"].map((t) => ({ t, c: "dong-vat" as const, l: 1 as const }));
const STROKE: Op[] = [["b", "pen", 0, 8, 10, 10], ["p", 5, 5]];

function match(count: number, rules: Partial<RulesConfig> = {}) {
  const clock = { now: 0 };
  const players = Array.from({ length: count }, (_, seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  const room = { live: players };
  const state = relayRules.create({
    matchId: "m", players, random: () => 0.3,
    settings: { rules: { ...DEFAULT_RULES, mode: "relay", ...rules }, pool: POOL, now: () => clock.now, connected: () => room.live },
  });
  const act = (id: string, action: RelayAction) => relayRules.apply(state, id, action, clock.now);
  const tick = (ms: number) => {
    clock.now += ms;
    if (relayRules.mode === "turn-based") relayRules.onDeadline!(state, clock.now);
  };
  return { state, players, room, act, tick };
}

function work(state: RelayState, id: string, act: (id: string, action: RelayAction) => boolean) {
  const { step, phase } = state;
  if (phase === "draw") {
    act(id, { type: "ink", step, base: 0, ops: STROKE });
    return act(id, { type: "ink-done", step, total: STROKE.length });
  }
  return act(id, { type: "text", step, text: `${phase} ${id}` });
}

describe("relay rules", () => {
  it.each([3, 4, 5, 6, 7, 8, 9, 10])("passes every notebook to %i different people, never back to its owner", (count) => {
    const { state, players, act } = match(count);
    for (let step = 0; step < count; step++) {
      expect(state.step).toBe(step);
      for (const p of players) expect(work(state, p.id, act)).toBe(true);
    }
    expect(state.phase).toBe("recap");
    for (const chain of state.chains) {
      const people = chain.entries.map((e) => e.playerId);
      expect(people[0]).toBe(chain.ownerId);
      expect(new Set(people).size).toBe(count);
      expect(chain.entries.map((e) => e.kind)).toEqual(people.map((_, i) => i % 2 ? "drawing" : "text"));
    }
  });

  it("shows a drawer only the word and a guesser only the drawing", () => {
    const { state, players, act } = match(3);
    players.forEach((p) => work(state, p.id, act));
    expect(relayRules.getPlayerView(state, "p1").prompt).toBe("write p0");
    players.forEach((p) => work(state, p.id, act));
    const seen = relayRules.getPlayerView(state, "p2");
    expect(seen.picture).toEqual({ id: "0:1", total: 2 });
    expect(seen.drawings).toEqual([{ id: "0:1", base: 0, items: STROKE, total: 2 }]);
    expect(JSON.stringify(seen)).not.toContain("write p");
    expect(seen.recap).toBeNull();
  });

  it("fills in missing work when time runs out", () => {
    const { state, tick, act } = match(3);
    act("p0", { type: "text", step: 0, text: "trà đá" });
    tick(60_000);
    expect(state.chains.map((c) => c.entries[0])).toMatchObject([{ text: "trà đá" }, { skipped: false }, { skipped: false }]);
    expect(POOL.map((w) => w.t)).toContain((state.chains[1].entries[0] as { text: string }).text);
    act("p1", { type: "ink", step: 1, base: 0, ops: STROKE });
    tick(200_000);
    expect(state.chains[0].entries[1]).toMatchObject({ kind: "drawing", ink: { ops: STROKE } });
    tick(60_000);
    expect(state.phase).toBe("recap");
    expect(state.chains[0].entries[2]).toMatchObject({ skipped: true });
  });

  it("accepts resent ink once and refuses gaps or incomplete drawings", () => {
    const { state, players, act } = match(3);
    players.forEach((p) => work(state, p.id, act));
    act("p0", { type: "ink", step: 1, base: 0, ops: STROKE });
    act("p0", { type: "ink", step: 1, base: 1, ops: [STROKE[1], ["u"]] });
    act("p0", { type: "ink", step: 1, base: 9, ops: STROKE });
    expect(state.inks.p0.ops).toEqual([...STROKE, ["u"]]);
    expect(act("p0", { type: "ink-done", step: 1, total: 5 })).toBe(false);
    expect(act("p0", { type: "ink-done", step: 1, total: 3 })).toBe(true);
  });

  it("waits briefly for a dropped player, then goes on without them", () => {
    const { state, players, room, act, tick } = match(4);
    room.live = players.slice(0, 3);
    room.live.forEach((p) => work(state, p.id, act));
    tick(1000);
    expect(state.step).toBe(0);
    tick(AWAY_MS);
    expect(state.step).toBe(1);
    room.live = players.slice(0, 1);
    tick(1000);
    tick(AWAY_MS);
    expect(state.phase).not.toBe("final");
    work(state, players[0].id, act);
    tick(1000);
    expect(state.step).toBe(2);
  });

  it("reveals one entry at a time and lets only the leader skip ahead", () => {
    const { state, players, act, tick } = match(3);
    for (let step = 0; step < 3; step++) players.forEach((p) => work(state, p.id, act));
    const shown = () => relayRules.getPlayerView(state, "p2").recap!.chains.map((c) => c.entries.length);
    expect(shown()).toEqual([1]);
    expect(act("p1", { type: "next", chain: 0, shown: 1 })).toBe(false);
    expect(act("p0", { type: "next", chain: 0, shown: 1 })).toBe(true);
    expect(act("p0", { type: "next", chain: 0, shown: 1 })).toBe(false);
    expect(shown()).toEqual([2]);
    tick(6000);
    tick(6000);
    expect(shown()).toEqual([3, 1]);
    for (let i = 0; i < 6; i++) tick(6000);
    expect(state.phase).toBe("final");
    expect(shown()).toEqual([3, 3, 3]);
  });

  it("ends at once when there are too few people", () => {
    const { state, tick } = match(2);
    tick(1);
    expect(state.abortedReason).toContain("3");
  });

  it.each([2, 3, 5, 10])("stitch: %i players draw each picture at most once each, starting with its author", (count) => {
    const { state, players, act } = match(count, { mode: "stitch", parts: 4 });
    const parts = Math.min(4, count);
    expect(state.plan.steps).toBe(1 + parts);
    for (let step = 0; step <= parts; step++) {
      expect(state.step).toBe(step);
      if (step) players.forEach((p) => expect(relayRules.getPlayerView(state, p.id).prompt).toMatch(/^write p/));
      players.forEach((p) => work(state, p.id, act));
    }
    expect(state.phase).toBe("recap");
    state.chains.forEach((chain, owner) => {
      expect(chain.entries.map((e) => e.kind)).toEqual(["text", ...Array(parts).fill("drawing")]);
      const artists = chain.entries.slice(1).map((e) => e.playerId);
      expect(artists).toEqual(Array.from({ length: parts }, (_, k) => `p${(owner + k) % count}`));
      expect(new Set(artists).size).toBe(parts);
    });
  });

  it("stitch: sends the part above, and older parts only when a fill depends on them", () => {
    const { state, players, act } = match(3, { mode: "stitch", parts: 4 });
    players.forEach((p) => work(state, p.id, act));
    expect(relayRules.getPlayerView(state, "p0").above).toBeNull();
    players.forEach((p) => work(state, p.id, act));
    const second = relayRules.getPlayerView(state, "p1");
    expect(second.above).toEqual([{ id: "0:1", total: 2 }]);
    expect(second.drawings.map((d) => d.id)).toEqual(["0:1"]);
    expect(act("p1", { type: "have", items: [["0:1", 2]] })).toBe(false);
    expect(relayRules.getPlayerView(state, "p1").drawings).toEqual([]);
    act("p1", { type: "ink", step: 2, base: 0, ops: [["f", 4, 5, 5]] });
    act("p1", { type: "ink-done", step: 2, total: 1 });
    work(state, "p0", act);
    work(state, "p2", act);
    expect(relayRules.getPlayerView(state, "p2").above!.map((d) => d.id)).toEqual(["0:1", "0:2"]);
    expect(relayRules.getPlayerView(state, "p0").above!.map((d) => d.id)).toEqual(["1:2"]);
  });

  it("rejects malformed actions", () => {
    for (const raw of [null, [], { type: "text", step: 0, text: "   " }, { type: "text", text: "a" },
      { type: "ink", step: 1, base: -1, ops: STROKE }, { type: "ink", step: 1, base: 0, ops: [["zz"]] },
      { type: "have", items: [["__proto__", 1]] }, { type: "next", chain: "0", shown: 1 }]) {
      expect(relayRules.parseAction(raw)).toBeNull();
    }
    expect(chainFor(0, 1, 3)).toBe(2);
  });
});
