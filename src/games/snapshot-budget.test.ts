import { expect, it } from "vitest";
import { compressSnapshot, readPacket } from "@/core/network/snapshot-codec";
import { tankMazeRules } from "./tank-maze/logic/rules";
import { createMazeCodec } from "./tank-maze/client/maze-codec";
import { veDoanTuRules } from "./ve-doan-tu/logic/rules";
import { DEFAULT_RULES } from "./ve-doan-tu/logic/settings";

function room(count: number) {
  return {
    matchId: "sizing", random: () => 0.25,
    players: Array.from({ length: count }, (_, seat) => ({
      seat, id: "player-00000000-0000-0000-0000-" + String(seat).padStart(12, "0"), name: "Người chơi " + seat,
    })),
  };
}

function check(view: unknown, compact = view) {
  const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const raw = encode(view);
  const packed = compressSnapshot(encode(compact));
  expect(packed.byteLength).toBeLessThan(raw.byteLength / 2);
  const result = JSON.parse(new TextDecoder().decode(readPacket(packed)));
  expect(result).toEqual(JSON.parse(JSON.stringify(compact)));
  return result;
}

it("round trips a 10-player Bắn xe tăng snapshot and regenerates the board", () => {
  const context = room(10);
  const state = tankMazeRules.create({ ...context, settings: { seed: 789, roundSeconds: 120 } });
  for (let i = 0; i < 60; i++) tankMazeRules.step(state, 1 / 60, i * 1000 / 60);
  const view = tankMazeRules.getPlayerView(state, context.players[1].id);
  const codec = createMazeCodec();
  const result = check(view, codec.encode(view));
  expect(codec.decode(result)).toEqual(JSON.parse(JSON.stringify(view)));
});

it("keeps 10-player Vẽ Đoán Từ incremental delta snapshots compact", () => {
  const context = room(10);
  let clock = 0;
  const state = veDoanTuRules.create({
    ...context,
    settings: {
      rules: { ...DEFAULT_RULES, choices: "1" },
      pool: [{ t: "bánh chưng", c: "tet-nha-ba", l: 1 }],
      now: () => clock,
    },
  });
  for (let i = 0; i < 15; i++) {
    veDoanTuRules.apply(
      state,
      context.players[0].id,
      { type: "op", ops: [["b", "pen", 0, 8, i * 20, 100], ["p", 4, 2, 4, 2, 4, 2, 4, 2]] },
      (clock += 50),
    );
  }
  const view = veDoanTuRules.getPlayerView(state, context.players[1].id);
  const bytes = new TextEncoder().encode(JSON.stringify(view)).byteLength;
  expect(bytes).toBeLessThan(6000);
  expect(view.word).toBeNull();
});

it("keeps a 4-player Lật Đật ragdoll snapshot compact", async () => {
  const { initPhysics } = await import("./lat-dat/logic/physics");
  const { soloRules } = await import("./lat-dat/logic/solo/rules");
  await initPhysics();
  const context = room(4);
  const state = soloRules.create({ ...context, settings: { mode: "solo", map: "sky-ruins", maxHp: 100, target: 3 } });
  try {
    for (const p of context.players) soloRules.apply(state, p.id, { type: "ready", round: 1 }, 0);
    for (let i = 0; i < 300; i++) soloRules.step(state, 1 / 60, i * 1000 / 60);
    const view = soloRules.getPlayerView(state, context.players[1].id);
    check(view);
    expect(new TextEncoder().encode(JSON.stringify(view)).byteLength).toBeLessThan(4500);
  } finally {
    state.game.world.free();
  }
});
