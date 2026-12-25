import { describe, expect, it } from "vitest";
import type { Player } from "@/core/game/contracts";
import { veDoanTuRules } from "./rules";
import { DEFAULT_RULES } from "./settings";
import type { WordEntry } from "./words/types";

const PLAYERS: Player[] = [
  { id: "p0", name: "Lan", seat: 0 },
  { id: "p1", name: "Minh", seat: 1 },
  { id: "p2", name: "Nam", seat: 2 },
];

const POOL: WordEntry[] = [
  { t: "bánh chưng", c: "van-hoa-viet", l: 1 },
  { t: "con mèo", c: "dong-vat", l: 1 },
  { t: "xe đạp", c: "phuong-tien", l: 1 },
  { t: "phở bò", c: "do-an-viet", l: 1 },
  { t: "mặt trời", c: "thien-nhien", l: 1 },
  { t: "quả táo", c: "thuc-vat", l: 1 },
];

describe("ve-doan-tu rules", () => {
  it("admits a queued peer before assigning the next round's drawers and guesses", () => {
    const initial = PLAYERS.slice(0, 2);
    let connected = initial;
    const state = veDoanTuRules.create({
      matchId: "queued", players: initial, random: () => 0,
      settings: {
        rules: { ...DEFAULT_RULES, rounds: 2, choices: "1" },
        pool: POOL, now: () => 0,
        connected: () => connected, roundPlayers: () => (connected = PLAYERS),
      },
    });
    if (veDoanTuRules.mode !== "turn-based") throw new Error("Expected turn-based rules");
    for (let turn = 0; turn < 2; turn++) {
      expect(state.turnOrder).toEqual(["p0", "p1"]);
      veDoanTuRules.onDeadline!(state, state.phaseEndsAt!);
      veDoanTuRules.onDeadline!(state, state.phaseEndsAt!);
    }
    expect(state.turnOrder).toEqual(["p0", "p1", "p2"]);
    expect(state.eligibleGuessers.has("p2")).toBe(true);
    expect(veDoanTuRules.getPlayerView(state, "p2").players).toHaveLength(3);
    expect(veDoanTuRules.apply(state, "p2", { type: "guess", text: state.secretWord!.t }, state.phaseStartedAt + 10)).toBe(true);
    expect(state.scores.p2).toBeGreaterThan(0);
  });

  it("hides secret word and correct guesses from unsolved guessers, and awards points cleanly", () => {
    let clock = 1000;
    const used: string[] = [];
    const connected = [...PLAYERS];

    const state = veDoanTuRules.create({
      matchId: "m1",
      players: PLAYERS,
      random: () => 0,
      settings: {
        rules: { ...DEFAULT_RULES, rounds: 1, drawSeconds: 80, pickSeconds: 15, hints: 2 },
        pool: POOL,
        now: () => clock,
        connected: () => connected,
        onWordUsed: (w) => used.push(w.t),
      },
    });

    // Picking phase: only drawer sees choices
    const vDrawerPick = veDoanTuRules.getPlayerView(state, "p0");
    const vGuesserPick = veDoanTuRules.getPlayerView(state, "p1");
    expect(vDrawerPick.phase).toBe("picking");
    expect(vDrawerPick.choices).toHaveLength(3);
    expect(vGuesserPick.choices).toBeNull();
    expect(JSON.stringify(vGuesserPick)).not.toContain("bánh chưng");

    // Drawer picks index 0 ("bánh chưng")
    clock += 2000;
    expect(veDoanTuRules.apply(state, "p0", { type: "pick", index: 0 }, clock)).toBe(true);
    expect(used).toEqual(["bánh chưng"]);

    // Drawing phase: guessers cannot see the word
    const vGuesserDraw = veDoanTuRules.getPlayerView(state, "p1");
    expect(vGuesserDraw.phase).toBe("drawing");
    expect(vGuesserDraw.word).toBeNull();
    expect(vGuesserDraw.mask).toContain("_");
    expect(JSON.stringify(vGuesserDraw)).not.toContain("bánh chưng");

    // Drawer draws a stroke
    expect(
      veDoanTuRules.apply(state, "p0", { type: "op", ops: [["b", "pen", 0, 8, 10, 10], ["p", 5, 5]] }, clock),
    ).toBe(true);
    // Non-drawer cannot draw
    expect(
      veDoanTuRules.apply(state, "p1", { type: "op", ops: [["c"]] }, clock),
    ).toBe(false);

    // Close guess only shown to p1
    clock += 1000;
    expect(veDoanTuRules.apply(state, "p1", { type: "guess", text: "banh chun" }, clock)).toBe(true);
    const p1LogAfterClose = veDoanTuRules.getPlayerView(state, "p1").log.items;
    const p2LogAfterClose = veDoanTuRules.getPlayerView(state, "p2").log.items;
    expect(p1LogAfterClose.some((l) => l.kind === "close")).toBe(true);
    expect(p2LogAfterClose.some((l) => l.kind === "close")).toBe(false);

    // p1 guesses right (without accents) -> public log hides the answer!
    clock += 1000;
    expect(veDoanTuRules.apply(state, "p1", { type: "guess", text: "banh chung" }, clock)).toBe(true);
    const v2AfterP1 = veDoanTuRules.getPlayerView(state, "p2");
    expect(v2AfterP1.word).toBeNull();
    expect(JSON.stringify(v2AfterP1)).not.toContain("bánh chưng");
    expect(JSON.stringify(v2AfterP1)).not.toContain("banh chung");
    expect(v2AfterP1.log.items.some((l) => l.kind === "ok" && l.text.includes("Minh"))).toBe(true);

    // p1 solver chat is hidden from p2 (unsolved)
    clock += 1000;
    expect(veDoanTuRules.apply(state, "p1", { type: "guess", text: "ve dep qua" }, clock)).toBe(true);
    expect(veDoanTuRules.getPlayerView(state, "p2").log.items.some((l) => l.text === "ve dep qua")).toBe(false);
    expect(veDoanTuRules.getPlayerView(state, "p0").log.items.some((l) => l.text === "ve dep qua")).toBe(true);

    // p2 guesses right -> turn ends early (all-guessed) and drawer gets sweep bonus
    clock += 1000;
    expect(veDoanTuRules.apply(state, "p2", { type: "guess", text: "bánh chưng" }, clock)).toBe(true);
    expect(state.phase).toBe("reveal");
    expect(state.scores["p0"]).toBeGreaterThan(350);
    expect(state.scores["p1"]).toBeGreaterThan(state.scores["p2"]);

    // ack does not trigger publish
    expect(
      veDoanTuRules.apply(state, "p1", { type: "ack", turn: state.turn, ops: 2, log: 1, scoresRev: state.scoresRev }, clock),
    ).toBe(false);
  });

  it("revokes turn points when drawer disconnects and keeps the match going for one player", () => {
    let clock = 0;
    let connected = [...PLAYERS];
    const state = veDoanTuRules.create({
      matchId: "m2",
      players: PLAYERS,
      random: () => 0,
      settings: {
        rules: { ...DEFAULT_RULES, choices: "1" },
        pool: POOL,
        now: () => clock,
        connected: () => connected,
      },
    });
    expect(state.phase).toBe("drawing");

    clock += 5000;
    veDoanTuRules.apply(state, "p1", { type: "guess", text: state.secretWord!.t }, clock);
    expect(state.scores["p1"]).toBeGreaterThan(0);

    // Drawer p0 leaves
    connected = [PLAYERS[1], PLAYERS[2]];
    if (veDoanTuRules.mode !== "turn-based") throw new Error("Expected turn-based rules");
    veDoanTuRules.onDeadline!(state, clock + 1000);
    expect(state.phase).toBe("reveal");
    expect(state.scores["p0"]).toBe(0);
    expect(state.scores["p1"]).toBe(0);

    // Another player leaves -> the next turn goes to whoever is here, not the end
    connected = [PLAYERS[1]];
    veDoanTuRules.onDeadline?.(state, clock + 7000);
    expect(state.phase).toBe("drawing");
    expect(state.drawerId).toBe("p1");

    // Someone back in the middle of a turn may guess again
    connected = [PLAYERS[1], PLAYERS[2]];
    veDoanTuRules.onDeadline?.(state, clock + 8000);
    expect(state.eligibleGuessers.has("p2")).toBe(true);
  });
});
