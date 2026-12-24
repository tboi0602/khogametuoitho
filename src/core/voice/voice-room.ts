import { loadRtcConfiguration } from "../network/ice-config";
import type { Transport } from "../network/transport";
import { openMicrophone, type Microphone } from "./microphone";
import { VoiceLink } from "./voice-link";
import { openVoiceChannel, type VoiceSignal } from "./voice-signal";

export type VoicePeerView = { mic: boolean; speaking: boolean; muted: boolean; status: "idle" | "connecting" | "connected" | "failed" };
export type VoiceView = { mic: boolean; busy: boolean; speaking: boolean; error: string; peers: Record<string, VoicePeerView> };
export const silentVoice: VoiceView = { mic: false, busy: false, speaking: false, error: "", peers: {} };

type Peer = VoicePeerView & { link?: VoiceLink; incoming?: { link: string; candidates: RTCIceCandidateInit[] }; audio?: HTMLAudioElement; opening: boolean; retries: number; retry?: ReturnType<typeof setTimeout>; heardAt: number };

const SPEAKING_LEVEL = 0.02;
const SPEAKING_HOLD_MS = 500;
const MAX_RETRIES = 4;
// Relay credentials last 30 minutes. Refresh well before they expire.
const CONFIG_LIFETIME_MS = 10 * 60_000;

/**
 * Voice for one room: a direct audio link between each pair of people, opened only once
 * somebody in that pair turns a microphone on. The lower player id always makes the offer.
 */
export class VoiceRoom {
  private peers = new Map<string, Peer>();
  private present = new Set<string>();
  private muted = new Set<string>();
  private microphone: Microphone | null = null;
  private channel: ReturnType<typeof openVoiceChannel>;
  private busy = false;
  private error = "";
  private speaking = false;
  private spokeAt = -Infinity;
  private disposed = false;
  private config?: { at: number; value: Promise<RTCConfiguration> };
  private meter: ReturnType<typeof setInterval>;
  private blocked = false;

  constructor(private options: { transport: Transport; sessionId: string; playerId: string; host: boolean; onChange: (view: VoiceView) => void }) {
    this.channel = openVoiceChannel({ ...options, isPresent: (id) => this.present.has(id), receive: (from, signal) => this.receive(from, signal) });
    this.meter = setInterval(() => this.measure(), 150);
  }

  setPeers(ids: readonly string[]) {
    const next = new Set(ids.filter((id) => id !== this.options.playerId));
    // A signal can arrive before the roster does, so only drop people who were listed before.
    for (const id of this.present) if (!next.has(id)) this.remove(id);
    const added = [...next].filter((id) => !this.present.has(id));
    this.present = next;
    for (const id of added) {
      this.peer(id);
      this.channel.send(id, { kind: "state", mic: !!this.microphone, ask: true });
    }
    this.publish();
  }

  async toggleMicrophone() {
    if (this.busy || this.disposed) return;
    if (this.microphone) { this.useMicrophone(null); return; }
    this.busy = true;
    this.error = "";
    this.publish();
    try {
      const microphone = await openMicrophone(() => {
        if (this.microphone !== microphone) return;
        this.error = "Micro đã bị ngắt. Kiểm tra thiết bị rồi bật lại.";
        this.useMicrophone(null);
      });
      if (this.disposed) { microphone.close(); return; }
      this.useMicrophone(microphone);
    } catch (cause) {
      this.error = cause instanceof Error ? cause.message : "Không bật được micro.";
    } finally {
      this.busy = false;
      this.publish();
    }
  }

  toggleMuted(id: string) {
    if (!this.muted.delete(id)) this.muted.add(id);
    const peer = this.peers.get(id);
    if (peer) {
      peer.muted = this.muted.has(id);
      if (peer.audio) peer.audio.muted = peer.muted;
    }
    this.publish();
  }

  dispose() {
    this.disposed = true;
    clearInterval(this.meter);
    this.waitForGesture(false);
    this.channel.stop();
    this.microphone?.close();
    this.microphone = null;
    for (const id of [...this.peers.keys()]) this.remove(id);
  }

  private useMicrophone(next: Microphone | null) {
    this.microphone?.close();
    this.microphone = next;
    this.speaking = false;
    for (const [id, peer] of this.peers) {
      peer.link?.setTrack(next?.track ?? null);
      if (next && peer.status === "failed") peer.retries = 0;
      this.channel.send(id, { kind: "state", mic: !!next, ask: false });
      this.connect(id);
    }
    this.publish();
  }

  private peer(id: string) {
    let peer = this.peers.get(id);
    if (!peer) {
      peer = { mic: false, speaking: false, muted: this.muted.has(id), status: "idle", opening: false, retries: 0, heardAt: -Infinity };
      this.peers.set(id, peer);
    }
    return peer;
  }

  private receive(from: string, signal: VoiceSignal) {
    if (this.disposed) return;
    const peer = this.peer(from);
    if (signal.kind === "state") {
      if (signal.mic && !peer.mic && peer.status === "failed") peer.retries = 0;
      peer.mic = signal.mic;
      if (signal.ask) this.channel.send(from, { kind: "state", mic: !!this.microphone, ask: false });
      this.connect(from);
      this.publish();
    } else if (signal.kind === "offer") {
      if (from < this.options.playerId) void this.accept(from, signal.link, signal.sdp);
    } else if (signal.kind === "ice" && peer.incoming?.link === signal.link) {
      if (peer.incoming.candidates.length < 100) peer.incoming.candidates.push(signal.candidate);
    } else if (peer.link?.id === signal.link) {
      const link = peer.link;
      if (signal.kind === "answer") void link.answered(signal.sdp).catch(() => this.failed(from, link));
      else if (signal.kind === "ice") void link.addCandidate(signal.candidate);
      else this.failed(from, link);
    }
  }

  private connect(id: string) {
    const peer = this.peers.get(id);
    if (!peer || peer.link || peer.opening || peer.retry || this.options.playerId > id) return;
    if ((!this.microphone && !peer.mic) || peer.retries > MAX_RETRIES) return;
    void this.open(id, crypto.randomUUID(), (link) => link.offer());
  }

  private async accept(id: string, linkId: string, sdp: string) {
    const peer = this.peer(id);
    this.closeLink(peer);
    // Routes follow the offer immediately, while the relay settings may still be loading.
    const incoming = peer.incoming = { link: linkId, candidates: [] as RTCIceCandidateInit[] };
    await this.open(id, linkId, (link) => {
      if (peer.incoming === incoming) peer.incoming = undefined;
      for (const candidate of incoming.candidates) void link.addCandidate(candidate);
      return link.accept(sdp);
    });
  }

  private async open(id: string, linkId: string, negotiate: (link: VoiceLink) => Promise<void>) {
    const peer = this.peer(id);
    peer.opening = true;
    peer.status = "connecting";
    this.publish();
    let link: VoiceLink | undefined;
    try {
      const config = await this.configuration();
      if (this.disposed || this.peers.get(id) !== peer) return;
      this.closeLink(peer);
      link = peer.link = new VoiceLink(linkId, config, this.microphone?.track ?? null,
        (signal) => this.channel.send(id, signal),
        (track) => this.play(peer, track),
        (state) => {
          if (state === "connected") { peer.status = "connected"; peer.retries = 0; this.publish(); }
          else if (state === "failed") {
            this.channel.send(id, { kind: "reset", link: linkId });
            this.failed(id, link!);
          }
        });
      peer.opening = false;
      await negotiate(link);
    } catch {
      this.failed(id, link);
    } finally {
      peer.opening = false;
    }
  }

  private failed(id: string, link: VoiceLink | undefined) {
    const peer = this.peers.get(id);
    if (this.disposed || !peer || peer.link !== link) return;
    this.closeLink(peer);
    peer.status = "failed";
    peer.retries++;
    clearTimeout(peer.retry);
    peer.retry = setTimeout(() => { peer.retry = undefined; this.connect(id); }, 1500 * peer.retries);
    this.publish();
  }

  private configuration() {
    if (!this.config || Date.now() - this.config.at > CONFIG_LIFETIME_MS) {
      const value = loadRtcConfiguration().then(({ iceServers, iceTransportPolicy }) => ({ iceServers, iceTransportPolicy }));
      this.config = { at: Date.now(), value };
      value.catch(() => { if (this.config?.value === value) this.config = undefined; });
    }
    return this.config.value;
  }

  private play(peer: Peer, track: MediaStreamTrack) {
    const audio = peer.audio ??= new Audio();
    audio.muted = peer.muted;
    audio.srcObject = new MediaStream([track]);
    void audio.play().catch((cause: unknown) => {
      if (cause instanceof DOMException && cause.name === "NotAllowedError") this.waitForGesture(true);
    });
  }

  /** Browsers may hold sound back until the page is clicked once. */
  private waitForGesture(wait: boolean) {
    if (wait === this.blocked) return;
    this.blocked = wait;
    for (const type of ["pointerdown", "keydown"] as const) {
      if (wait) window.addEventListener(type, this.resume, true);
      else window.removeEventListener(type, this.resume, true);
    }
  }
  private resume = () => {
    this.waitForGesture(false);
    for (const { audio } of this.peers.values()) if (audio?.paused) void audio.play().catch(() => { /* Still blocked. */ });
  };

  private measure() {
    const now = performance.now();
    let changed = false;
    if ((this.microphone?.level() ?? 0) > SPEAKING_LEVEL) this.spokeAt = now;
    const speaking = !!this.microphone && now - this.spokeAt < SPEAKING_HOLD_MS;
    if (speaking !== this.speaking) { this.speaking = speaking; changed = true; }
    for (const peer of this.peers.values()) {
      if (peer.mic && (peer.link?.level() ?? 0) > SPEAKING_LEVEL) peer.heardAt = now;
      const heard = peer.mic && now - peer.heardAt < SPEAKING_HOLD_MS;
      if (heard !== peer.speaking) { peer.speaking = heard; changed = true; }
    }
    if (changed) this.publish();
  }

  private closeLink(peer: Peer) {
    peer.link?.close();
    peer.link = undefined;
    if (peer.audio) { peer.audio.pause(); peer.audio.srcObject = null; }
  }

  private remove(id: string) {
    const peer = this.peers.get(id);
    if (!peer) return;
    clearTimeout(peer.retry);
    this.closeLink(peer);
    this.peers.delete(id);
  }

  private publish() {
    if (this.disposed) return;
    const peers: VoiceView["peers"] = {};
    for (const [id, { mic, speaking, muted, status }] of this.peers) peers[id] = { mic, speaking, muted, status };
    this.options.onChange({ mic: !!this.microphone, busy: this.busy, speaking: this.speaking, error: this.error, peers });
  }
}
