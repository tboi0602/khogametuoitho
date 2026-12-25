import { expect, it } from "vitest";
import type { RoomState } from "@/core/room/room";
import { recoverSeat, seatProof, seatId } from "./return-seat";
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
    rulesConfig: { mode: "solo", map: "sky-archipelago" },
    minPlayers: 2,
    maxPlayers: 10,
    members: ["host", "b", "c", "d", "e", "f", "g", "h", "i", id].map((id, seat) => ({
      id,
      seat,
      name: "Same",
      host: seat === 0,
      connected: seat !== 9,
    })),
  };
  const back = recoverSeat(room, id, new Set())!;
  expect(back.members.length).toBe(10);
  expect(back.members[9].connected).toBe(true);
  expect(recoverSeat(back, id, new Set())).toBeNull();
  expect(recoverSeat(room, id, new Set([id]))).toBeNull();
  expect(recoverSeat({ ...room, gameId: "different" }, id, new Set())).toBeNull();
});
