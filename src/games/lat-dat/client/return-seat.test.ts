import { expect, it } from "vitest";
import type { RoomState } from "@/core/room/room";
import { recoverSeat, seatProof, seatId } from "./return-seat";
import { rememberCrew, interrupted, clearInterruption, readInterruption } from "./cloud-recovery";
import type { View } from "../logic/rules";
it("matches a returning player in a full room, binds proofs to the room and rejects duplicates", async () => {
  const proof = await seatProof("4356"),
    id = (await seatId("4356", proof))!;
  expect(id).toBeTruthy();
  expect(await seatId("1111", proof)).toBeNull();
  expect(await seatId("1111", await seatProof("1111"))).toBe(id);
  const room: RoomState = {
    code: "4356",
    sessionId: "s",
    gameId: "lat-dat",
    phase: "playing",
    minPlayers: 2,
    maxPlayers: 4,
    members: ["host", "b", "c", id].map((id, seat) => ({
      id,
      seat,
      name: "Same",
      ready: false,
      host: seat === 0,
      connected: seat !== 3,
    })),
  };
  const back = recoverSeat(room, id, new Set())!;
  expect(back.members.length).toBe(4);
  expect(back.members[3].connected).toBe(true);
  expect(recoverSeat(back, id, new Set())).toBeNull();
  expect(recoverSeat(room, id, new Set([id]))).toBeNull();
  expect(recoverSeat({ ...room, gameId: "different" }, id, new Set())).toBeNull();
});
it("exposes the confirmed crew only after interruption, never after completion or leave", () => {
  const v = {
    revision: 2,
    phase: "play",
    racers: [
      { id: "a", flag: 2, visited: 7, fin: null },
      { id: "b", flag: 5, visited: 63, fin: null },
    ],
  } as View;
  rememberCrew("run", v);
  expect(readInterruption(2)).toBeUndefined();
  interrupted();
  expect(readInterruption(2)?.members.b.flag).toBe(5);
  expect(readInterruption(1)).toBeUndefined();
  rememberCrew("run", { ...v, phase: "done" });
  interrupted();
  expect(readInterruption(2)).toBeUndefined();
  rememberCrew("run", v);
  clearInterruption();
  interrupted();
  expect(readInterruption(2)).toBeUndefined();
});

it("carries only latched doors and discovered shortcuts into the replacement room", () => {
  const snapshot = {
    revision: 3,
    phase: "play",
    racers: [{ id: "a", flag: 7, visited: 255, fin: null }],
    secrets: 2,
    latches: { "wind-lock-0": { locked: true }, "wind-lock-1": { locked: false, held: 0.5 } },
  } as unknown as View;
  rememberCrew("test", snapshot);
  interrupted();
  expect(readInterruption(3)).toMatchObject({ unlocked: 1, secrets: 2 });
  expect(readInterruption(2)).toBeUndefined();
  clearInterruption();
});
