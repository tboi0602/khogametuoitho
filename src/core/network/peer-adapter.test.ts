import { EventEmitter } from "node:events";
import type { DataConnection, Peer } from "peerjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PeerTransport, waitForPeer } from "./peer-adapter";

class FakePeer extends EventEmitter {
  destroy = vi.fn();
}
class FakeConnection extends EventEmitter {
  open = false;
  close = vi.fn(() => this.emit("close"));
  send = vi.fn();
}

afterEach(() => vi.useRealTimers());

describe("PeerJS connection lifecycle", () => {
  it("bounds signaling waits and destroys a peer that never opens", async () => {
    vi.useFakeTimers();
    const peer = new FakePeer();
    const result = expect(waitForPeer(peer as unknown as Peer)).rejects.toThrow("không phản hồi");
    await vi.advanceTimersByTimeAsync(15_000);
    await result;
    expect(peer.destroy).toHaveBeenCalledOnce();
    expect(peer.listenerCount("open")).toBe(0);
    expect(peer.listenerCount("error")).toBe(0);
  });

  it("cleans signaling listeners after success", async () => {
    const peer = new FakePeer();
    const result = waitForPeer(peer as unknown as Peer);
    peer.emit("open");
    await result;
    expect(peer.destroy).not.toHaveBeenCalled();
    expect(peer.listenerCount("error")).toBe(0);
  });

  it("rejects signaling errors and releases the peer", async () => {
    const peer = new FakePeer();
    const result = expect(waitForPeer(peer as unknown as Peer)).rejects.toThrow("dịch vụ phòng");
    peer.emit("error", new Error("network"));
    await result;
    expect(peer.destroy).toHaveBeenCalledOnce();
  });

  it("cancels pending signaling when leaving the screen", async () => {
    const peer = new FakePeer();
    const controller = new AbortController();
    const result = expect(waitForPeer(peer as unknown as Peer, controller.signal)).rejects.toThrow("Đã hủy");
    controller.abort();
    await result;
    expect(peer.destroy).toHaveBeenCalledOnce();
    peer.emit("open");
    expect(peer.destroy).toHaveBeenCalledOnce();
  });

  it("forwards peer-unavailable errors after signaling succeeds", () => {
    const peer = new FakePeer();
    const connection = new FakeConnection();
    const transport = new PeerTransport(connection as unknown as DataConnection, peer as unknown as Peer);
    const status = vi.fn();
    transport.subscribeStatus(status);
    peer.emit("error", Object.assign(new Error("missing room"), { type: "peer-unavailable" }));
    expect(status).toHaveBeenLastCalledWith("error");
    transport.close();
    expect(peer.listenerCount("error")).toBe(0);
  });

  it("fails pending connections on signaling disconnect but preserves established P2P", () => {
    const peer = new FakePeer();
    const connection = new FakeConnection();
    const transport = new PeerTransport(connection as unknown as DataConnection, peer as unknown as Peer);
    peer.emit("disconnected");
    expect(transport.status).toBe("error");
    connection.open = true;
    connection.emit("open");
    peer.emit("disconnected");
    expect(transport.status).toBe("connected");
    const status = vi.fn();
    transport.subscribeStatus(status);
    transport.close();
    expect(status).toHaveBeenCalledTimes(1);
  });
});
