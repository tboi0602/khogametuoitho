import { matchTransport } from "../network/match-transport";
import type { Player } from "@/core/game/contracts";

// One color per seat, shared by every game lobby and in-game HUD.
export const SEAT_COLORS = ["#e31c17", "#20c51a", "#153ddb", "#f08a0c", "#8e2fd0", "#0fa3a3", "#e0459b", "#7b4a1e", "#c9b30a", "#1d1d1d"];


export type RoomPhase = "waiting" | "character-select" | "synchronizing" | "countdown" | "playing" | "paused" | "finished" | "closed";

export type RoomMember = Player & { ready: boolean; host: boolean; connected: boolean; appearance?: unknown };

export type RoomState = {
  code: string;
  sessionId: string;
  gameId: string;
  phase: RoomPhase;
  minPlayers: number;
  maxPlayers: number;
  members: RoomMember[];
  queue?: RoomMember[];
  rulesConfig?: unknown;
  inLounge?: boolean;
};

export function returnToLounge(room: RoomState): RoomState {
  const members = room.members.filter(member => member.connected);
  const taken = new Set(members.map(member => member.seat));
  const queue: RoomMember[] = [];
  for (const member of room.queue ?? []) {
    if (!member.connected) continue;
    const seat = Array.from({ length: room.maxPlayers }, (_, index) => index).find(index => !taken.has(index));
    if (seat === undefined) { queue.push({ ...member, ready: false }); continue; }
    taken.add(seat);
    members.push({ ...member, seat });
  }
  return { ...room, phase: "waiting", inLounge: true, queue,
    members: members.map(member => ({ ...member, ready: false })) };
}

export function roomPlayers(members: readonly RoomMember[]): Player[] {
  return members.map(({ id, name, seat, character }) => ({ id, name, seat, character }));
}

export function randomId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function createRoomCode() {
  // Rejection sampling avoids modulo bias and preserves leading zeroes.
  const value = new Uint16Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= 60000);
  return String(value[0] % 10000).padStart(4, "0");
}

export function normalizeRoomCode(value: string) {
  return value.replace(/[^0-9]/g, "").slice(0, 4);
}

export function hostPeerId(roomCode: string) {
  return `kgt-prod-${matchTransport}-${normalizeRoomCode(roomCode).toLowerCase()}`;
}

export function canStartRoom(room: RoomState) {
  return room.phase === "waiting" &&
    Number.isInteger(room.minPlayers) && room.minPlayers >= 1 &&
    Number.isInteger(room.maxPlayers) && room.maxPlayers >= room.minPlayers &&
    room.members.length >= room.minPlayers && room.members.length <= room.maxPlayers &&
    room.members.every((member) => member.ready && member.connected);
}

export function getRematchRoom(room: RoomState): RoomState | null {
  if (room.phase !== "playing" && room.phase !== "finished") return null;
  const members = room.members.filter(({ connected }) => connected);
  if (members.length < room.minPlayers || members.length > room.maxPlayers || !members.some(({ host }) => host)) return null;
  return { ...room, members };
}

export function setReady(room: RoomState, playerId: string, ready: boolean): RoomState {
  if (room.phase === "playing") return { ...room, queue: room.queue?.map(member => member.id === playerId && member.connected ? { ...member, ready } : member) };
  if (room.phase !== "waiting" && room.phase !== "character-select") return room;
  return { ...room, members: room.members.map((member) => member.id === playerId ? { ...member, ready } : member) };
}

/** Only the authenticated seat can update its public cosmetics. Preserve ready flags. */
export function setAppearance(room: RoomState, playerId: string, raw: unknown, parse?: (value: unknown) => unknown): RoomState {
  if (!parse || room.phase !== "waiting" || !room.inLounge) return room;
  const member = room.members.find(m => m.id === playerId && m.connected);
  if (!member) return room;
  const appearance = parse(raw);
  if (appearance == null || JSON.stringify(member.appearance) === JSON.stringify(appearance)) return room;
  return { ...room, members: room.members.map(m => m === member ? { ...m, appearance } : m) };
}

export function setCharacter(room: RoomState, playerId: string, character: string): RoomState {
  if (room.phase !== "waiting" && room.phase !== "character-select" || !character) return room;
  if (room.members.some((member) => member.id !== playerId && member.character === character)) return room;
  return { ...room, members: room.members.map((member) => member.id === playerId ? { ...member, character, ready: false } : member) };
}

export function addMember(room: RoomState, member: RoomMember): RoomState {
  if (room.phase !== "waiting") throw new Error("ROOM_STARTED");
  if (room.members.length >= room.maxPlayers) throw new Error("ROOM_FULL");
  if (room.members.some((item) => item.id === member.id)) return room;
  return { ...room, members: [...room.members.map((item) => ({ ...item, ready: false })), member] };
}
