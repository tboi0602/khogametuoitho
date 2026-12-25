import type { RoomState } from "@/core/room/room";

// A browser tab owns a seat, independently of the displayed name, the peer id and the host.
// The room gets a proof scoped to its own code, never the private key.
const KEY = "lat-dat:seat:v2";
const algorithm = { name: "ECDSA", namedCurve: "P-256" } as const;
const signing = { name: "ECDSA", hash: "SHA-256" };
type Identity = { privateKey: JsonWebKey; publicKey: JsonWebKey };
let identity: Promise<Identity> | undefined;
async function loadIdentity(): Promise<Identity> {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Identity;
  } catch {
    /* A private tab can retain the seat while mounted. */
  }
  const pair = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  const value = {
    privateKey: await crypto.subtle.exportKey("jwk", pair.privateKey),
    publicKey: await crypto.subtle.exportKey("jwk", pair.publicKey),
  };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* in memory */
  }
  return value;
}
const claim = (code: string) => new TextEncoder().encode("lat-dat/return/" + code);
export async function seatProof(code: string) {
  const key = await (identity ??= loadIdentity());
  const priv = await crypto.subtle.importKey("jwk", key.privateKey, algorithm, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign(signing, priv, claim(code)));
  return JSON.stringify([key.publicKey.x, key.publicKey.y, btoa(String.fromCharCode(...signature))]);
}
export async function seatId(code: string, proof: unknown) {
  if (typeof proof !== "string" || proof.length > 300) return null;
  try {
    const [x, y, sig] = JSON.parse(proof);
    if (![x, y].every((c) => typeof c === "string" && /^[\w-]{43}$/.test(c)) || typeof sig !== "string") return null;
    const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x, y }, algorithm, true, ["verify"]);
    const raw = Uint8Array.from(atob(sig), (c) => c.charCodeAt(0));
    if (!(await crypto.subtle.verify(signing, key, raw, claim(code)))) return null;
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await crypto.subtle.exportKey("raw", key)));
    return "ld-" + Array.from(hash.slice(0, 16), (v) => v.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}
export function cloudSession(room: RoomState | null) {
  return room?.gameId === "lat-dat" && ((room.rulesConfig as { map?: string } | undefined)?.map ?? "cloud") === "cloud";
}
export function recoverSeat(room: RoomState, id: string, excluded: Set<string>) {
  if (!cloudSession(room) || room.phase !== "playing" || excluded.has(id)) return null;
  const old = room.members.find((m) => m.id === id);
  if (!old || (old.connected && !old.away) || old.host) return null;
  return { ...room, members: room.members.map((m) => (m === old ? { ...m, connected: true, away: false } : m)) };
}
export function forgetIdentity() {
  identity = undefined;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* in memory */
  }
}
