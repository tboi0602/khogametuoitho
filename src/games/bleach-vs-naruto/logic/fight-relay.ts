import type { GameRules } from "@/core/game/contracts";

export type Packet = unknown[];
export type LinkState = {
  guest: string;
  incoming: Packet[];
  receive?: (packet: Packet) => void;
  outgoing: Packet | null;
};
const byte = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 255;
const id = (s: unknown) => s === null || (typeof s === "string" && s.length <= 150);

export function parsePacket(value: unknown, fromHost: boolean): Packet | null {
  if (!Array.isArray(value) || !value.length || value.length > 22) return null;
  const [kind, op, data] = value;
  if (kind === "READY" && value.length === 1) return value;
  if (kind === "FRAME") {
    const size = fromHost ? (op === 9 ? 8 : op === 10 ? 22 : 0) : op === 8 ? 6 : 0;
    return value.length === size && value.slice(1).every(byte) ? value : null;
  }
  if (kind === "SELECT") {
    if (op === 1 && value.length === 3 && Array.isArray(data) && [1, 3].includes(data.length) && data.every(id)) return value;
    if (fromHost && op === 2 && value.length === 2) return value;
    if (fromHost && op === 3 && value.length === 11 && value.slice(2).every(id)) return value;
  }
  if (fromHost && kind === "SYNC") {
    if (op === 4 && value.length === 2) return value;
    if (op === 7 && value.length === 7 && Number.isInteger(data) && typeof value[3] === "boolean" &&
        typeof value[4] === "boolean" && value.slice(5).every(Number.isSafeInteger)) return value;
  }
  return null;
}

// Host only. The LAN engine uses the guest frame number as a pacing limit.
// Keep the original input bytes and authoritative host timeline unchanged.
// At 30 Hz allow one keyframe (3 ticks) for the round trip plus one
// guest input interval (2 ticks). Hysteresis avoids oscillation on noisy RTT.
const maxLead = 5;
export function createFramePacer() {
  let lead = 0;
  let lastLimit = 0;
  return (packet: Packet, rtt: number | undefined): Packet => {
    if (packet[0] !== "FRAME" || packet[1] !== 8) return packet;
    const frame = (packet[2] as number) * 256 + (packet[3] as number);
    if (frame === 0) lastLimit = 0;
    if (frame > 32767) return packet;
    if (rtt === undefined || rtt < 8) lead = 0;
    else if (rtt >= 75) lead = maxLead;
    else if (rtt < 50 || !lead) lead = rtt < 50 ? 2 : 3;
    // Never move the gate backwards on a transition to a faster connection.
    // A new round starts at zero. Do not carry a prior round's limit across it.
    if (lastLimit > frame + maxLead) lastLimit = 0;
    const limit = Math.min(32767, Math.max(lastLimit, frame + lead));
    lastLimit = limit;
    if (limit === frame) return packet;
    return ["FRAME", 8, limit >> 8, limit & 255, packet[4], packet[5]];
  };
}

export const fightRules: GameRules<LinkState, Packet, Packet | null, string> = {
  mode: "realtime",
  create: ({ settings }) => ({ guest: settings, incoming: [], outgoing: null }),
  parseAction: raw => parsePacket(raw, false),
  apply(state, player, action) {
    if (player !== state.guest || state.incoming.length >= 128) return false;
    if (state.receive) state.receive(action);
    else state.incoming.push(action);
    return true;
  },
  step() {},
  getPlayerView: state => state.outgoing,
  getResult: () => null,
};
