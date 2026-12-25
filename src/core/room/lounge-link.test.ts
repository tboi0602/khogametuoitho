import { expect, it, vi } from "vitest";
import type { Transport } from "../network/transport";
import { PROTOCOL_VERSION } from "../protocol/messages";
import { loungeLink } from "./lounge-link";

function setup(host: boolean) {
  let listener = (_: unknown) => {};
  const transport = {
    send: vi.fn(), sendTo: vi.fn(),
    subscribe: (next: (raw: unknown) => void) => { listener = next; return () => {}; },
  } as unknown as Transport;
  const members = [{ id: "guest", connected: true }, { id: "gone", connected: false }];
  const link = loungeLink(transport, { session: () => "s1", channel: "lounge", host }, () => members);
  const onAction = vi.fn(), onState = vi.fn();
  link.subscribe({ onAction, onState });
  const receive = (extra: object) => listener({
    protocol: PROTOCOL_VERSION, sessionId: "s1", matchId: "lounge", type: "GAME_ACTION", payload: { jump: true }, ...extra,
  });
  return { transport, link, receive, onAction, onState };
}

it("gives the host actions from connected members of its own lounge only", () => {
  const { receive, onAction, onState } = setup(true);
  receive({ senderId: "guest" });
  receive({ senderId: "gone" });
  receive({ senderId: "stranger" });
  receive({ senderId: "guest", matchId: "match-1" });
  receive({ senderId: "guest", sessionId: "other" });
  receive({ type: "GAME_STATE", payload: { seq: 1, view: {} } });
  expect(onAction.mock.calls).toEqual([["guest", { jump: true }]]);
  expect(onState).not.toHaveBeenCalled();
});

it("gives a guest the host's view and sends the same messages both lounges used", () => {
  const { transport, link, receive, onAction, onState } = setup(false);
  receive({ type: "GAME_STATE", payload: { seq: 2, view: { seconds: 3 } } });
  receive({ senderId: "guest" });
  expect(onState.mock.calls).toEqual([[{ seconds: 3 }]]);
  expect(onAction).not.toHaveBeenCalled();

  const envelope = { protocol: PROTOCOL_VERSION, sessionId: "s1", matchId: "lounge" };
  const state = { ...envelope, type: "GAME_STATE", replaceable: true, payload: { seq: 4, view: "v" } };
  link.action("a");
  link.broadcast(4, "v");
  link.sendView("guest", 4, "v");
  expect(transport.send).toHaveBeenNthCalledWith(1, { ...envelope, type: "GAME_ACTION", payload: "a" });
  expect(transport.send).toHaveBeenNthCalledWith(2, state);
  expect(transport.sendTo).toHaveBeenCalledWith("guest", state);
});
