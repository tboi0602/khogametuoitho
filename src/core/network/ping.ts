import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "./transport";

// Round trips use one monotonic clock, never the remote peer's clock.
export function monitorPing(transport: Transport, sessionId: string, matchId: string, host: boolean, peers: readonly string[], update: (ms: number | null) => void) {
  const samples = new Map<string, { ms: number; at: number }>();
  const pending = new Map<string, number>();
  const envelope = { protocol: PROTOCOL_VERSION, sessionId, matchId };
  const publish = () => {
    const now = performance.now();
    for (const [id, sample] of samples) if (now - sample.at > 6000) samples.delete(id);
    update(samples.size && (!host || peers.every(id => samples.has(id))) ? Math.max(...Array.from(samples.values(), s => s.ms)) : null);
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
      samples.set(id, { ms: Math.max(0, Math.round(performance.now() - sentAt)), at: performance.now() });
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
    if (value !== "connected") { samples.clear(); pending.clear(); update(null); }
  });
  probe();
  const timer = setInterval(probe, 2000);
  return () => { clearInterval(timer); unsubscribe(); status(); samples.clear(); pending.clear(); };
}
