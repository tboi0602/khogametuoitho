import { EventEmitter } from "node:events";
import { afterEach, expect, it, vi } from "vitest";
import { keepSignaling } from "./keep-signaling";

class FakePeer extends EventEmitter {
  destroyed = false;
  disconnected = false;
  reconnect = vi.fn(() => { this.disconnected = false; });
  drop() { this.disconnected = true; this.emit("disconnected"); }
}

afterEach(() => vi.useRealTimers());

it("comes back to the signaling server with a growing delay until stopped", () => {
  vi.useFakeTimers();
  const peer = new FakePeer();
  const stop = keepSignaling(peer);
  peer.drop();
  vi.advanceTimersByTime(1000);
  expect(peer.reconnect).toHaveBeenCalledTimes(1);
  peer.drop();
  vi.advanceTimersByTime(1999);
  expect(peer.reconnect).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(peer.reconnect).toHaveBeenCalledTimes(2);
  peer.drop();
  stop();
  vi.advanceTimersByTime(20_000);
  expect(peer.reconnect).toHaveBeenCalledTimes(2);
});
