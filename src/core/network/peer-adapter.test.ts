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
  it("flushes the newest snapshot on WebRTC drain and releases the listener on close", () => {
    vi.useFakeTimers();
    const channel = Object.assign(new EventTarget(), { bufferedAmount: 32000, bufferedAmountLowThreshold: 0 });
    const wire = Object.assign(new FakeConnection(), { open: true, dataChannel: channel });
    const peer = new FakePeer();
    const transport = new PeerTransport(wire as unknown as DataConnection, peer as unknown as Peer);
    const send = (seq: number) => transport.send({ type: "GAME_STATE", replaceable: true, payload: { seq } });
    for (let n = 0; n < 50; n++) send(n);
    expect(vi.getTimerCount()).toBe(1);
    expect(wire.send).not.toHaveBeenCalled();
    channel.bufferedAmount = 0;
    channel.dispatchEvent(new Event("bufferedamountlow"));
    expect(wire.send).toHaveBeenCalledOnce();
    expect(JSON.parse(new TextDecoder().decode(wire.send.mock.calls[0][0] as ArrayBuffer)).payload.seq).toBe(49);
    expect(vi.getTimerCount()).toBe(0);
    channel.bufferedAmount = 64000;
    send(50);
    transport.close();
    channel.dispatchEvent(new Event("bufferedamountlow"));
    expect(wire.send).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
    expect(channel.bufferedAmountLowThreshold).toBe(0);
  });

  it("keeps established data channels usable if signaling or a different guest fails", () => {
    const peer = new FakePeer();
    const wire = Object.assign(new FakeConnection(), { open: true });
    const transport = new PeerTransport(wire as unknown as DataConnection, peer as unknown as Peer);
    for (const type of ["network", "socket-error", "peer-unavailable", "webrtc"]) peer.emit("error", { type });
    expect(transport.status).toBe("connected");
    transport.send({ type: "GAME_ACTION" });
    expect(wire.send).toHaveBeenCalledOnce();
    wire.emit("close");
    expect(transport.status).toBe("closed");
    transport.close();
  });

  it("allows transient ICE loss, then releases a vanished guest even if its channel stays open", () => {
    vi.useFakeTimers();
    const pc = { iceConnectionState: "connected" };
    const wire = Object.assign(new FakeConnection(), { open: true, peerConnection: pc });
    const transport = new PeerTransport(wire as unknown as DataConnection, new FakePeer() as unknown as Peer);
    const ice = (state: string) => wire.emit("iceStateChanged", pc.iceConnectionState = state);
    vi.advanceTimersByTime(30000);
    expect(wire.close).not.toHaveBeenCalled();
    ice("disconnected");
    vi.advanceTimersByTime(9999);
    ice("connected");
    vi.advanceTimersByTime(15000);
    expect(transport.status).toBe("connected");
    ice("disconnected");
    vi.advanceTimersByTime(5000);
    ice("disconnected");
    vi.advanceTimersByTime(5000);
    expect(wire.close).toHaveBeenCalledOnce();
    expect(transport.status).toBe("closed");
    transport.close();
    expect(vi.getTimerCount()).toBe(0);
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

describe("state side channel", () => {
  const state = (seq: number) => ({ type: "GAME_STATE", replaceable: true, matchId: "m", payload: { seq } });
  const setup = (lossyState?: number) => {
    const fast = { readyState: "open", bufferedAmount: 0, binaryType: "", send: vi.fn(), close: vi.fn(),
      onmessage: undefined as undefined | ((event: { data: unknown }) => void) };
    const createDataChannel = vi.fn(() => fast);
    const wire = Object.assign(new FakeConnection(), {
      open: false, metadata: { lossyState }, peerConnection: { createDataChannel }, dataChannel: { bufferedAmount: 0 },
    });
    const transport = new PeerTransport(wire as unknown as DataConnection, new FakePeer() as unknown as Peer);
    wire.open = true;
    wire.emit("open");
    return { fast, wire, transport, createDataChannel };
  };

  it("sends replaceable states without retransmits and keeps actions reliable", () => {
    const { fast, wire, transport, createDataChannel } = setup(1);
    expect(createDataChannel).toHaveBeenCalledWith("kgt-state", { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
    transport.send(state(1));
    transport.send({ type: "GAME_ACTION" });
    expect(fast.send).toHaveBeenCalledOnce();
    expect(wire.send).toHaveBeenCalledOnce();
    fast.bufferedAmount = 1_000_000;
    transport.send(state(2));
    expect(fast.send).toHaveBeenCalledOnce();
    expect(wire.send).toHaveBeenCalledOnce();
    transport.close();
  });

  it("ignores a state that arrives after a newer one", () => {
    const { fast, wire, transport } = setup(1);
    const seen: number[] = [];
    transport.subscribe((message) => seen.push((message as ReturnType<typeof state>).payload.seq));
    fast.onmessage!({ data: state(2) });
    fast.onmessage!({ data: state(1) });
    wire.emit("data", state(1));
    wire.emit("data", state(3));
    expect(seen).toEqual([2, 3]);
    transport.close();
  });

  it("stays on the reliable channel with an older peer", () => {
    const { createDataChannel, wire, transport } = setup(undefined);
    expect(createDataChannel).not.toHaveBeenCalled();
    transport.send(state(1));
    expect(wire.send).toHaveBeenCalledOnce();
    transport.close();
  });
});
