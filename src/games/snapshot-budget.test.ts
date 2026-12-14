import { expect, it } from "vitest";
import { compressSnapshot, readPacket } from "@/core/network/snapshot-codec";
import { tankMazeRules } from "./tank-maze/logic/rules";
import { createMazeCodec } from "./tank-maze/client/maze-codec";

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
