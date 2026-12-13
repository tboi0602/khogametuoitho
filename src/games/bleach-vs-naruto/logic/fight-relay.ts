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
  if (!Array.isArray(value) || !value.length || value.length > 39) return null;
  const [kind, op, data] = value;
  if (kind === "READY" && value.length === 1) return value;
  if (kind === "FRAME") {
    // State includes a 16-bit timer and four float32 values per fighter.
    const size = fromHost ? (op === 9 ? 8 : op === 10 ? 39 : 0) : op === 8 ? 6 : 0;
    if (value.length !== size || !value.slice(1).every(byte)) return null;
    if (op === 10) {
      const floats = new DataView(Uint8Array.from(value.slice(7)).buffer);
      for (let offset = 0; offset < floats.byteLength; offset += 4) {
        if (!Number.isFinite(floats.getFloat32(offset))) return null;
      }
    }
    return value;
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

// Only the local host engine sees the extra byte. Never rewrite the guest's
// acknowledgement: it identifies the exact next frame the guest will play.
export function createFramePacer() {
  let windowSize = 4;
  let previousRtt: number | undefined;
  return (packet: Packet, rtt: number | undefined): Packet => {
    if (packet[0] !== "FRAME" || packet[1] !== 8) return packet;
    if (rtt !== undefined && rtt !== previousRtt) {
      // At 30 Hz cover the round trip plus scheduling on the two browsers.
      const target = Math.min(12, Math.ceil(rtt * 30 / 1000) + 2);
      if (previousRtt === undefined || target > windowSize || target < windowSize - 1) {
        windowSize = target;
      }
      previousRtt = rtt;
    }
    return [...packet, windowSize];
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
