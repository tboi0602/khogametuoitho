import { describe, expect, it, vi } from "vitest";
import type { Transport } from "../network/transport";
import { createGameRuntime } from "../game/runtime";
import { tankMazeRules } from "@/games/tank-maze/logic/rules";
import { setRoundPlayers } from "@/games/tank-maze/logic/round-roster";
import { admitReadyQueue, disconnectRoomMember, enqueueForNextRound } from "./round-queue";
import { roomPlayers, setReady, type RoomState } from "./room";

describe("host round admission and new guest synchronization", () => {
  it("keeps the match/score, replaces a disconnected seat, and accepts the admitted guest's input", () => {
    let receiveHost: (raw: unknown) => void = () => {};
    let receiveGuest: (raw: unknown) => void = () => {};
    const hostTransport: Transport = {
      status: "connected", send: vi.fn(), close: vi.fn(),
      sendTo: (id, message) => { if (id === "new") receiveGuest(message); },
      subscribe: listener => { receiveHost = listener; return () => {}; }, subscribeStatus: () => () => {},
    };
    const guestTransport: Transport = {
      status: "connected", close: vi.fn(),
      send: raw => receiveHost({ ...(raw as object), senderId: "new" }),
      subscribe: listener => { receiveGuest = listener; return () => {}; }, subscribeStatus: () => () => {},
    };
    let room: RoomState = { code: "0427", sessionId: "session", gameId: "tank-maze", phase: "playing", minPlayers: 2, maxPlayers: 2, members: [
      { id: "host", name: "Host", seat: 0, ready: true, host: true, connected: true, character: "luffy" },
      { id: "old", name: "Old", seat: 1, ready: true, host: false, connected: true },
    ] };
    const base = { matchId: "unchanged-match", sessionId: "session", settings: { seed: 42, roundSeconds: 0 }, random: Math.random, rules: tankMazeRules };
    const host = createGameRuntime({ ...base, players: room.members, mode: "host", playerId: "host", transport: hostTransport, onView: vi.fn() });
    const state = host.state!;
    state.round = 3; state.scores.host = 5; state.scores.old = 2;
    room = enqueueForNextRound(room, { id: "new", name: "New", seat: -1, ready: false, host: false, connected: true });
    room = setReady(room, "new", true);
    expect(state.players.map(p => p.id)).toEqual(["host", "old"]);
    room = disconnectRoomMember(room, "old");
    const admission = admitReadyQueue(room);
    expect(admission.admitted.map(p => p.id)).toEqual(["new"]);
    state.phase = "round-end"; state.nextRoundIn = 0;
    const nextPlayers = roomPlayers(admission.room.members);
    expect(setRoundPlayers(state, nextPlayers)).toBe(true);
    host.setPlayers(nextPlayers);
    host.step(1 / 60, 100);
    expect(state.matchId).toBe("unchanged-match");
    expect(state.round).toBe(4);
    expect(state.scores.host).toBe(5);
    expect(state.scores.new).toBe(0);
    expect(state.tanks.map(t => t.playerId)).toEqual(["host", "new"]);
    expect(state.tanks[0].character).toBe("luffy");
    const onView = vi.fn();
    const guest = createGameRuntime({ ...base, players: admission.room.members, mode: "guest", playerId: "new", transport: guestTransport, onView });
    expect(onView).toHaveBeenCalledWith(expect.objectContaining({
      matchId: "unchanged-match", round: 4, scores: expect.objectContaining({ host: 5, new: 0 }),
      tanks: expect.arrayContaining([expect.objectContaining({ playerId: "host", character: "luffy" })]),
    }));
    guest.dispatch({ seq: 1, forward: true, backward: false, turnLeft: false, turnRight: false, fire: false });
    expect(state.inputs.new?.forward).toBe(true);
    guest.dispose(); host.dispose();
  });
});
