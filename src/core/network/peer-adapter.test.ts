import { EventEmitter } from "node:events";
import type { DataConnection, Peer } from "peerjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PeerTransport, waitForPeer } from "./peer-adapter";

class FakePeer extends EventEmitter {
  destroy = vi.fn();
}
class FakeConnection extends EventEmitter {
  open = false;
  serialization = "binary";
  close = vi.fn(() => this.emit("close"));
  send = vi.fn<(message: unknown) => void>();
}

afterEach(() => vi.useRealTimers());

describe("PeerJS connection lifecycle", () => {
  it("flushes a fresh snapshot without waiting for a throttled background retry", () => {
    vi.useFakeTimers();
    const wire = Object.assign(new FakeConnection(), {
      open: true, dataChannel: { bufferedAmount: 20000 },
    });
    const transport = new PeerTransport(wire as unknown as DataConnection, new FakePeer() as unknown as Peer);
    const send = (seq: number) => transport.send({ type: "GAME_STATE", replaceable: true, payload: { seq } });
    send(1);
    expect(wire.send).not.toHaveBeenCalled();
    wire.dataChannel.bufferedAmount = 0;
    // No timer callbacks run while the browser delays the host tab's timers.
    send(2);
    expect(wire.send).toHaveBeenCalledOnce();
    expect(JSON.parse(new TextDecoder().decode(wire.send.mock.calls[0][0] as ArrayBuffer)).payload.seq).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
    transport.close();
  });
  it("explains when the requested host no longer exists", () => {
    const peer = new FakePeer();
    const wire = new FakeConnection();
    const transport = new PeerTransport(wire as unknown as DataConnection, peer as unknown as Peer);
    peer.emit("error", { type: "peer-unavailable" });
    expect(transport.status).toBe("error");
    expect(transport.errorMessage).toContain("Không tìm thấy chủ phòng");
    transport.close();
  });
  it.each([["host", "srflx", "P2P"], ["relay", "host", "TURN"], ["host", "relay", "TURN"]])(
    "checks the selected ICE path %s to %s and queue", async (local, remote, route) => {
      const report = new Map(Object.entries({
        transport: { type: "transport", selectedCandidatePairId: "pair" },
        pair: { type: "candidate-pair", id: "pair", state: "succeeded", localCandidateId: "a", remoteCandidateId: "b" },
        a: { candidateType: local }, b: { candidateType: remote },
        old: { type: "candidate-pair", nominated: true, id: "old", state: "succeeded", localCandidateId: "oldRelay" },
        oldRelay: { candidateType: "relay" },
      }));
      const wire = Object.assign(new FakeConnection(), {
        open: true, dataChannel: { bufferedAmount: 18000 }, peerConnection: { getStats: async () => report },
      });
      const transport = new PeerTransport(wire as unknown as DataConnection, new FakePeer() as unknown as Peer);
      expect(await transport.health()).toEqual({ route, queued: 18000 });
      transport.close();
    });

  it("keeps only the latest replaceable state under backpressure without delaying actions", () => {
    vi.useFakeTimers();
    const wire = Object.assign(new FakeConnection(), {
      open: true, metadata: { snapshotDeflate: 1 }, dataChannel: { bufferedAmount: 20000 },
    });
    const transport = new PeerTransport(wire as unknown as DataConnection, new FakePeer() as unknown as Peer);
    const receive = vi.fn();
    transport.subscribe(receive);
    const send = (seq: number) => transport.send({
      type: "GAME_STATE", replaceable: true, payload: { seq, view: "test".repeat(800) },
    });
    send(1);
    send(2);
    transport.send({ type: "GAME_ACTION", payload: 1 });
    expect(wire.send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(new TextDecoder().decode(wire.send.mock.calls[0][0] as ArrayBuffer)).type).toBe("GAME_ACTION");
    wire.dataChannel.bufferedAmount = 0;
    vi.advanceTimersByTime(12);
    const bytes = wire.send.mock.calls[1][0] as ArrayBuffer;
    expect(bytes.byteLength).toBeLessThan(1024);
    wire.emit("data", bytes);
    expect(receive.mock.calls[0][0].payload.seq).toBe(2);
    wire.dataChannel.bufferedAmount = 90000;
    send(3);
    transport.close();
    expect(vi.getTimerCount()).toBe(0);
  });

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

  it("preserves JSON semantics and UTF-8 in binary snapshots above the old channel limit", () => {
    const peer = new FakePeer();
    const wire = new FakeConnection();
    wire.open = true;
    const transport = new PeerTransport(wire as unknown as DataConnection, peer as unknown as Peer);
    const receive = vi.fn();
    transport.subscribe(receive);
    const snapshot = {
      type: "GAME_STATE",
      payload: {
        seq: 1,
        name: "Người chơi 🚀",
        bullets: Array.from({ length: 96 }, (_, id) => ({
          id, ownerId: "player-00000000-0000-0000-0000-000000000000",
          x: 123.123456789, y: 234.123456789, vx: 23.123456789, vy: 34.123456789,
          age: 0.123456789, kind: "frag", sourceWeapon: "mine", fragment: true, stopped: undefined,
        })),
      },
    };
    transport.send(snapshot);
    const bytes = wire.send.mock.lastCall![0] as ArrayBuffer;
    expect(bytes).toBeInstanceOf(ArrayBuffer);
    expect(bytes.byteLength).toBeGreaterThan(16_300);
    wire.emit("data", bytes);
    expect(receive).toHaveBeenCalledTimes(1);
    wire.emit("data", new Uint8Array(bytes));
    expect(receive).toHaveBeenCalledTimes(2);
    expect(receive).toHaveBeenLastCalledWith(JSON.parse(JSON.stringify(snapshot)));
    transport.close();
  });

  it("keeps sending after a size error on an open data channel and reports closure", () => {
    const peer = new FakePeer();
    const connection = new FakeConnection();
    connection.open = true;
    const transport = new PeerTransport(connection as unknown as DataConnection, peer as unknown as Peer);
    const status = vi.fn();
    transport.subscribeStatus(status);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      connection.emit("error", Object.assign(new Error("Message too big"), { type: "message-too-big" }));
      expect(status.mock.calls).toEqual([["connected"]]);
      expect(warn).toHaveBeenCalledOnce();
      transport.send({ type: "GAME_STATE", payload: { seq: 2 } });
      expect(connection.send).toHaveBeenCalledOnce();
      connection.emit("close");
      expect(status).toHaveBeenLastCalledWith("closed");
    } finally {
      warn.mockRestore();
      transport.close();
    }
  });
});
