import { describe, expect, it } from "vitest";
import { parseProtocolMessage, PROTOCOL_VERSION } from "./messages";

const valid = { type: "ROUND_JOIN", protocol: PROTOCOL_VERSION, sessionId: "session", matchId: "same-match", payload: { seed: 42, players: [{ id: "host", name: "Host", seat: 0 }, { id: "new", name: "New", seat: 1 }] } };
describe("round admission protocol", () => {
  it("accepts the existing match and seed with a complete distinct roster", () => {
    expect(parseProtocolMessage(valid)).toEqual(valid);
  });
  it.each([
    { ...valid, matchId: "" }, { ...valid, protocol: -1 }, { ...valid, payload: { seed: "42", players: valid.payload.players } },
    { ...valid, payload: { seed: 42, players: [null] } },
    { ...valid, payload: { seed: 42, players: [valid.payload.players[0], valid.payload.players[0]] } },
    { ...valid, payload: { seed: 42, players: [{ id: "x", name: "X", seat: -1 }] } },
  ])("rejects malformed or duplicate admission rosters", message => {
    expect(parseProtocolMessage(message)).toBeNull();
  });
});
