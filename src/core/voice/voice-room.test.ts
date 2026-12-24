import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "../network/transport";
import { VoiceRoom, type VoiceView } from "./voice-room";
import { withSilenceSuppression } from "./voice-link";
import { parseVoiceSignal } from "./voice-signal";

const microphone = vi.hoisted(() => ({ close: vi.fn(), track: { id: "mic" }, level: () => 0 }));
vi.mock("./microphone", () => ({ openMicrophone: vi.fn(async () => microphone) }));
vi.mock("../network/ice-config", () => ({ loadRtcConfiguration: vi.fn(async () => ({ iceServers: [] })) }));

class FakePeerConnection {
  static all: FakePeerConnection[] = [];
  connectionState = "new";
  onconnectionstatechange?: () => void;
  onicecandidate?: (event: unknown) => void;
  ontrack?: (event: unknown) => void;
  candidates: unknown[] = [];
  closed = false;
  sender = { track: null as unknown, replaceTrack: async (track: unknown) => { this.sender.track = track; }, getParameters: () => ({ encodings: [{}] }), setParameters: async () => {} };
  constructor() { FakePeerConnection.all.push(this); }
  addTransceiver() { return { sender: this.sender }; }
  getTransceivers() { return [{ sender: this.sender, direction: "recvonly" }]; }
  async createOffer() { return { type: "offer", sdp: "offer" }; }
  async createAnswer() { return { type: "answer", sdp: "answer" }; }
  async setLocalDescription() {
    // Browsers report routes in a later task, after the description settles.
    setTimeout(() => this.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: "route" }) } }), 0);
  }
  async setRemoteDescription() {}
  async addIceCandidate(candidate: unknown) { this.candidates.push(candidate); this.change("connected"); }
  change(state: string) { this.connectionState = state; this.onconnectionstatechange?.(); }
  close() { this.closed = true; }
}

/** Same star layout as a real room: guests only reach the host. */
function network(ids: string[]) {
  const listeners = new Map(ids.map((id) => [id, new Set<(message: unknown) => void>()]));
  const deliver = (to: string, message: object) => listeners.get(to)?.forEach((listener) => listener(message));
  const [host] = ids;
  const transport = (id: string): Transport => ({
    status: "connected",
    send: (message) => { if (id !== host) deliver(host, { ...(message as object), senderId: id }); },
    sendTo: (to, message) => deliver(to, message as object),
    subscribe: (listener) => { listeners.get(id)!.add(listener); return () => { listeners.get(id)!.delete(listener); }; },
    subscribeStatus: () => () => {}, close: () => {},
  });
  const views: Record<string, VoiceView> = {};
  const rooms = Object.fromEntries(ids.map((id) => [id, new VoiceRoom({ transport: transport(id), sessionId: "s", playerId: id, host: id === host, onChange: (view) => { views[id] = view; } })]));
  for (const id of ids) rooms[id].setPeers(ids);
  return { rooms, views, transport, deliver };
}
const settle = () => vi.advanceTimersByTimeAsync(10);

describe("voice room", () => {
  let open: ReturnType<typeof network> | undefined;
  beforeEach(() => { vi.useFakeTimers(); FakePeerConnection.all = []; vi.stubGlobal("RTCPeerConnection", FakePeerConnection); microphone.close.mockClear(); });
  afterEach(() => { Object.values(open?.rooms ?? {}).forEach((room) => room.dispose()); open = undefined; vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("opens nothing until somebody turns a microphone on, then links only that person", async () => {
    open = network(["m-host", "a", "z"]);
    await settle();
    expect(FakePeerConnection.all).toHaveLength(0);
    await open.rooms.z.toggleMicrophone();
    await settle();
    expect(FakePeerConnection.all).toHaveLength(4);
    expect(open.views["a"].peers.z).toMatchObject({ mic: true, status: "connected" });
    expect(open.views["m-host"].peers.z).toMatchObject({ mic: true, status: "connected" });
    expect(open.views["a"].peers["m-host"].status).toBe("idle");
    expect(FakePeerConnection.all.every((pc) => pc.candidates.length === 1)).toBe(true);
    expect(FakePeerConnection.all.filter((pc) => pc.sender.track === microphone.track)).toHaveLength(2);
  });

  it("reuses the link when the microphone is switched off and releases the device", async () => {
    open = network(["b", "a"]);
    await open.rooms.a.toggleMicrophone();
    await settle();
    await open.rooms.a.toggleMicrophone();
    await settle();
    expect(microphone.close).toHaveBeenCalledOnce();
    expect(open.views.b.peers.a.mic).toBe(false);
    expect(FakePeerConnection.all).toHaveLength(2);
    expect(FakePeerConnection.all.every((pc) => pc.sender.track === null && !pc.closed)).toBe(true);
  });

  it("tells a late arrival who is already talking and closes the link of someone who left", async () => {
    open = network(["b", "a", "c"]);
    for (const id of ["a", "b"]) open.rooms[id].setPeers(["a", "b"]);
    open.rooms.c.setPeers([]);
    await open.rooms.a.toggleMicrophone();
    await settle();
    for (const id of ["a", "b", "c"]) open.rooms[id].setPeers(["a", "b", "c"]);
    await settle();
    expect(open.views.c.peers.a).toMatchObject({ mic: true, status: "connected" });
    for (const id of ["a", "b"]) open.rooms[id].setPeers(["a", "b"]);
    expect(open.views.a.peers.c).toBeUndefined();
    expect(FakePeerConnection.all.filter((pc) => pc.closed)).toHaveLength(1);
  });

  it("dials again after a failed link", async () => {
    open = network(["b", "a"]);
    await open.rooms.a.toggleMicrophone();
    await settle();
    FakePeerConnection.all[0].change("failed");
    expect(open.views.a.peers.b.status).toBe("failed");
    await vi.advanceTimersByTimeAsync(1600);
    expect(FakePeerConnection.all).toHaveLength(4);
    expect(open.views.a.peers.b.status).toBe("connected");
    expect(open.views.b.peers.a.status).toBe("connected");
  });

  it("stamps the real sender when the host forwards a signal", async () => {
    open = network(["m-host", "a", "z"]);
    await settle();
    const seen: unknown[] = [];
    open.transport("z").subscribe((message) => seen.push(message));
    open.transport("a").send({ type: "VOICE", protocol: PROTOCOL_VERSION, sessionId: "s", to: "z", from: "m-host", payload: { kind: "state", mic: true, ask: false } });
    expect(seen).toMatchObject([{ from: "a", to: "z" }]);
    open.transport("a").send({ type: "VOICE", protocol: PROTOCOL_VERSION, sessionId: "s", to: "stranger", payload: { kind: "state", mic: true, ask: false } });
    expect(seen).toHaveLength(1);
  });
});

it("rejects malformed voice signals", () => {
  for (const bad of [null, {}, { kind: "state", mic: 1, ask: true }, { kind: "offer", link: "x" }, { kind: "offer", link: "x", sdp: "x".repeat(20_001) }, { kind: "ice", link: "x", candidate: null }, { kind: "reset", link: "" }]) {
    expect(parseVoiceSignal(bad)).toBeNull();
  }
});

it("asks for silence suppression once", () => {
  const sdp = withSilenceSuppression("a=fmtp:111 minptime=10;useinbandfec=1\r\na=x");
  expect(sdp).toBe("a=fmtp:111 minptime=10;useinbandfec=1;usedtx=1\r\na=x");
  expect(withSilenceSuppression(sdp)).toBe(sdp);
});
