import { expect, it } from "vitest";
import {
  stepLoungeActor,
  spawnLoungeActor,
  idleLoungeInput,
  parseLoungeInput,
  nearConsole,
} from "./lounge";
import { loungeCountdown } from "./lounge-countdown";
import {
  admitReadyQueue,
  disconnectRoomMember,
  enqueueForNextRound,
} from "@/core/room/round-queue";
import { getRematchRoom, type RoomState } from "@/core/room/room";
import { rules } from "./rules";

it("keeps players inside the room and stops them at the console", () => {
  const p = spawnLoungeActor("host", 2);
  const input = { ...idleLoungeInput, forward: 1, run: true };
  for (let i = 0; i < 200; i++) stepLoungeActor(p, input, 0.05);
  expect(p.z).toBeGreaterThan(-6.6);
  expect(p.z).toBeLessThan(-5.4);
  expect(nearConsole(p)).toBe(true);
  p.z = 5;
  for (let i = 0; i < 200; i++)
    stepLoungeActor(p, { ...input, forward: 0, side: 1 }, 0.05);
  expect(Math.hypot(p.x, p.z)).toBeLessThan(23);
  expect(p.x).toBeGreaterThan(18);
  expect(nearConsole(p)).toBe(false);
});
it("uses game movement speeds and clears deer actions when switching to hunter", () => {
  const p = spawnLoungeActor("p", 2);
  stepLoungeActor(p, { ...idleLoungeInput, forward: 1, run: true }, 0.1);
  expect(p.z).toBeCloseTo(4.4);
  stepLoungeActor(p, { ...idleLoungeInput, jump: true, dash: true }, 0.01);
  expect(p.dash).toBeGreaterThan(6);
  stepLoungeActor(p, { ...idleLoungeInput, role: "hunter", forward: 1 }, 0.1);
  expect(p.jump).toBe(0);
  expect(p.dash).toBe(0);
  expect(p.role).toBe("hunter");
});
it("rejects malformed movement and unknown roles", () => {
  expect(parseLoungeInput({ ...idleLoungeInput, yaw: NaN })).toBeNull();
  expect(parseLoungeInput({ ...idleLoungeInput, forward: 99 })).toBeNull();
  expect(parseLoungeInput({ ...idleLoungeInput, role: "admin" })).toBeNull();
});
it("waits five full seconds and does not extend the countdown on repeated clicks", () => {
  const countdown = loungeCountdown();
  countdown.begin(100);
  countdown.begin(2100);
  expect(countdown.remaining(100)).toBe(5);
  expect(countdown.remaining(4100)).toBe(1);
  expect(countdown.finished(5099)).toBe(false);
  expect(countdown.finished(5100)).toBe(true);
  countdown.cancel();
  expect(countdown.active()).toBe(false);
  expect(countdown.remaining(6000)).toBe(0);
});
it("keeps a returning guest queued until the next match roster is prepared", () => {
  const member = (id: string, seat: number) => ({
    id,
    name: id,
    seat,
    host: seat === 0,
    connected: true,
    ready: false,
  });
  let room: RoomState = {
    code: "1234",
    sessionId: "same",
    gameId: "mist-herd",
    phase: "playing",
    inLounge: true,
    minPlayers: 2,
    maxPlayers: 2,
    members: [member("host", 0), member("old", 1)],
  };
  room = disconnectRoomMember(room, "old");
  room = enqueueForNextRound(room, member("returning", -1), true);
  expect(room.members.map((m) => m.id)).toEqual(["host", "old"]);
  const next = getRematchRoom(admitReadyQueue(room).room)!;
  expect(next.members.map((m) => m.id)).toEqual(["host", "returning"]);
  expect(next.members[1].seat).toBe(1);
  expect(next.sessionId).toBe("same");
});

it("allows the remaining player's rematch vote when a ready replacement is waiting", () => {
  const state = rules.create({
    matchId: "old",
    players: [
      { id: "host", seat: 0, name: "Host" },
      { id: "old", seat: 1, name: "Old" },
    ],
    random: () => 0,
    settings: { soloDeer: false },
  });
  state.winner = "hunter";
  state.connected = () => [{ id: "host" }, { id: "returning" }];
  expect(rules.getPlayerView(state, "host").rematch.unanimous).toBe(false);
  state.votes.add("host");
  expect(rules.getPlayerView(state, "host").rematch.unanimous).toBe(true);
  state.connected = () => [{ id: "host" }];
  expect(rules.getPlayerView(state, "host").rematch.unanimous).toBe(false);
});
