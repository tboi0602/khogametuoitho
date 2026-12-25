import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "../network/transport";

export type VoiceSignal =
  /** `ask` requests the other side's own state, so late arrivals catch up. */
  | { kind: "state"; mic: boolean; ask: boolean }
  | { kind: "offer" | "answer"; link: string; sdp: string }
  | { kind: "ice"; link: string; candidate: RTCIceCandidateInit }
  | { kind: "reset"; link: string };

const MAX_SDP = 20_000;
const MAX_CANDIDATE = 2_000;

export function parseVoiceSignal(raw: unknown): VoiceSignal | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value.kind === "state") {
    return typeof value.mic === "boolean" && typeof value.ask === "boolean" ? { kind: "state", mic: value.mic, ask: value.ask } : null;
  }
  const link = value.link;
  if (typeof link !== "string" || !link || link.length > 64) return null;
  if (value.kind === "reset") return { kind: "reset", link };
  if (value.kind === "offer" || value.kind === "answer") {
    return typeof value.sdp === "string" && value.sdp.length <= MAX_SDP ? { kind: value.kind, link, sdp: value.sdp } : null;
  }
  if (value.kind === "ice") {
    const item = value.candidate as RTCIceCandidateInit | null;
    if (!item || typeof item !== "object" || typeof item.candidate !== "string" || item.candidate.length > MAX_CANDIDATE) return null;
    return { kind: "ice", link, candidate: { candidate: item.candidate, sdpMid: item.sdpMid ?? null, sdpMLineIndex: item.sdpMLineIndex ?? null } };
  }
  return null;
}

type Envelope = { type?: unknown; protocol?: unknown; sessionId?: unknown; to?: unknown; from?: unknown; senderId?: unknown; payload?: unknown };

/**
 * Carries voice setup over the room's data channels. The host forwards signals between
 * guests and stamps the real sender. Audio itself never passes through here.
 */
export function openVoiceChannel(options: {
  transport: Transport;
  sessionId: string;
  playerId: string;
  host: boolean;
  isPresent: (id: string) => boolean;
  receive: (from: string, signal: VoiceSignal) => void;
}) {
  const { transport, sessionId, playerId, host, isPresent, receive } = options;
  const envelope = { type: "VOICE", protocol: PROTOCOL_VERSION, sessionId } as const;
  const stop = transport.subscribe((raw) => {
    if (!raw || typeof raw !== "object") return;
    const message = raw as Envelope;
    if (message.type !== "VOICE" || message.protocol !== PROTOCOL_VERSION || message.sessionId !== sessionId) return;
    const from = host ? message.senderId : message.from;
    if (typeof from !== "string" || from === playerId || typeof message.to !== "string") return;
    const signal = parseVoiceSignal(message.payload);
    if (!signal) return;
    if (message.to === playerId) receive(from, signal);
    else if (host && isPresent(from) && isPresent(message.to)) {
      transport.sendTo?.(message.to, { ...envelope, to: message.to, from, payload: signal });
    }
  });
  return {
    send(to: string, payload: VoiceSignal) {
      if (transport.status !== "connected") return;
      const message = { ...envelope, to, from: playerId, payload };
      if (host) transport.sendTo?.(to, message);
      else transport.send(message);
    },
    stop,
  };
}
