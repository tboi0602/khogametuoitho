import { expect, it } from "vitest";
import { compressSnapshot, readPacket } from "@/core/network/snapshot-codec";
import { tankMazeRules } from "./tank-maze/logic/rules";
import { createMazeCodec } from "./tank-maze/client/maze-codec";
import { duelRules } from "./block-duel/logic/versus/rules";
import { rules as chaosRules } from "./chaos-world/logic/rules";
import { defaults } from "./chaos-world/logic/settings";

function room(count: number) {
  return {
    matchId: "sizing", random: () => 0.25,
    players: Array.from({ length: count }, (_, seat) => ({
      seat, id: "player-00000000-0000-0000-0000-" + String(seat).padStart(12,"0"), name: "Người chơi " + seat,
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

it("round trips a 10-player Tank Maze snapshot and regenerates the board", () => {
  const context = room(10);
  const state = tankMazeRules.create({ ...context, settings: { seed: 789, roundSeconds: 120 } });
  for (let i=0; i<60; i++) tankMazeRules.step(state, 1/60, i*1000/60);
  const view = tankMazeRules.getPlayerView(state, context.players[1].id);
  const codec = createMazeCodec();
  const result = check(view, codec.encode(view));
  expect(codec.decode(result)).toEqual(JSON.parse(JSON.stringify(view)));
});

it("round trips an active 16-player Chaos World snapshot", () => {
  const context = room(16);
  const world = chaosRules.create({ ...context, settings: defaults });
  for (let i=0; i<60; i++) chaosRules.step(world, 1/60, i*1000/60);
  expect(world.fighters).toHaveLength(16);
  check(chaosRules.getPlayerView(world, context.players[1].id));
});

it("preserves every individual Block Duel view at 10 players", () => {
  const context = room(10);
  const state = duelRules.create({ ...context, settings: { seed: 789 } });
  for (const player of context.players) duelRules.apply(state, player.id, {type:"ready",series:1,round:1}, 0);
  for (let i=0; i<190; i++) duelRules.step(state, 1/60, i*1000/60);
  for (const player of context.players) {
    const view = check(duelRules.getPlayerView(state, player.id));
    expect(view.player.id).toBe(player.id);
    expect(view.opponents).toHaveLength(9);
  }
});
