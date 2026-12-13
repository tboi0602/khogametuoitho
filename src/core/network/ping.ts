import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "./transport";

const recentRtt = new WeakMap<Transport, number>();
export const getRoomRtt = (transport: Transport) => recentRtt.get(transport);

// Round trips use one monotonic clock, never the remote peer's clock.
export function monitorPing(transport: Transport, sessionId: string, matchId: string, host: boolean, peers: readonly string[], update: (ms: number | null) => void, quality?: (peer: string, jitter: number | null) => void) {
  const samples = new Map<string, { ms: number; at: number; jitter: number | null }>();
  const pending = new Map<string, number>();
  const envelope = { protocol: PROTOCOL_VERSION, sessionId, matchId };
  const publish = () => {
    const now = performance.now();
    for (const [id, sample] of samples) if (now - sample.at > 6000) samples.delete(id);
    const ms = samples.size && (!host || peers.every(id => samples.has(id))) ? Math.max(...Array.from(samples.values(), s => s.ms)) : null;
    if (ms === null) recentRtt.delete(transport);
    else recentRtt.set(transport, ms);
    update(ms);
  };
  const unsubscribe = transport.subscribe(raw => {
    if (!raw || typeof raw !== "object") return;
    const message = raw as { type?: string; protocol?: number; sessionId?: string; matchId?: string; senderId?: string; payload?: { sentAt?: number } };
    if (message.protocol !== PROTOCOL_VERSION || message.sessionId !== sessionId || message.matchId !== matchId) return;
    const id = host ? message.senderId : "host";
    const sentAt = message.payload?.sentAt;
    if (!id || (host && !peers.includes(id)) || typeof sentAt !== "number" || !Number.isFinite(sentAt)) return;
    if (message.type === "PING") {
      const reply = { ...envelope, type: "PONG", payload: { sentAt } };
      if (host) transport.sendTo?.(id, reply); else transport.send(reply);
    } else if (message.type === "PONG" && pending.get(`${id}:${sentAt}`) === sentAt && performance.now() - sentAt <= 6000) {
      pending.delete(`${id}:${sentAt}`);
      const at = performance.now();
      const ms = Math.max(0, Math.round(at - sentAt));
      const last = samples.get(id);
      const delta = last ? Math.abs(last.ms - ms) : null;
      const jitter = delta === null || last?.jitter == null ? delta : last.jitter * 0.75 + delta * 0.25;
      samples.set(id, { ms, at, jitter });
      if (quality && (!host || peers.every(peer => samples.has(peer)))) {
        let worst = id;
        for (const [peer, sample] of samples) if (sample.ms > samples.get(worst)!.ms) worst = peer;
        const variation = samples.get(worst)!.jitter;
        quality(worst, variation === null ? null : Math.round(variation));
      }
      publish();
    }
  });
  const probe = () => {
    publish();
    if (transport.status !== "connected") return;
    const sentAt = performance.now();
    for (const [key, at] of pending) if (sentAt - at > 6000) pending.delete(key);
    const message = { ...envelope, type: "PING", payload: { sentAt } };
    if (host) for (const id of peers) { pending.set(`${id}:${sentAt}`, sentAt); transport.sendTo?.(id, message); }
    else { pending.set(`host:${sentAt}`, sentAt); transport.send(message); }
  };
  const status = transport.subscribeStatus(value => {
    if (value !== "connected") { samples.clear(); pending.clear(); recentRtt.delete(transport); update(null); }
  });
  probe();
  const timer = setInterval(probe, 2000);
  return () => { recentRtt.delete(transport); clearInterval(timer); unsubscribe(); status(); samples.clear(); pending.clear(); };
}
