import type { Connection } from "../network/connection-options";
import { matchTransport } from "../network/match-transport";
import type { Player } from "@/core/game/contracts";

// One color per seat, shared by every game lobby and in-game HUD.
export const SEAT_COLORS = ["#e31c17", "#20c51a", "#153ddb", "#f08a0c", "#8e2fd0", "#0fa3a3", "#e0459b", "#7b4a1e", "#c9b30a", "#1d1d1d"];


export type RoomPhase = "waiting" | "character-select" | "synchronizing" | "countdown" | "playing" | "paused" | "finished" | "closed";

// `away` holds the seat of someone whose connection dropped and may come back.
export type RoomMember = Player & { host: boolean; connected: boolean; away?: boolean; appearance?: unknown };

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
  /** Chosen by the host when the room opens. Old rooms without it use the game's default. */
  connection?: Connection;
};

export function returnToLounge(room: RoomState): RoomState {
  const members = room.members.filter(member => member.connected);
  const taken = new Set(members.map(member => member.seat));
  const queue: RoomMember[] = [];
  for (const member of room.queue ?? []) {
    if (!member.connected) continue;
    const seat = Array.from({ length: room.maxPlayers }, (_, index) => index).find(index => !taken.has(index));
    if (seat === undefined) { queue.push(member); continue; }
    taken.add(seat);
    members.push({ ...member, seat });
  }
  return { ...room, phase: "waiting", inLounge: true, queue, members };
}

export function markAway(room: RoomState, playerId: string, away: boolean): RoomState {
  const stale = (member: RoomMember) => member.id === playerId && !!member.away !== away;
  if (![...room.members, ...(room.queue ?? [])].some(stale)) return room;
  const mark = (member: RoomMember) => stale(member) ? { ...member, away } : member;
  return { ...room, members: room.members.map(mark), ...(room.queue && { queue: room.queue.map(mark) }) };
}

export function restoreMember(room: RoomState, playerId: string): RoomState {
  const mark = (member: RoomMember) => member.id === playerId ? { ...member, connected: true, away: false } : member;
  return { ...room, members: room.members.map(mark), ...(room.queue && { queue: room.queue.map(mark) }) };
}

/** A new match starts with the people who are here now; the others keep a place in the queue. */
export function withoutAway(room: RoomState): RoomState {
  const away = room.members.filter((member) => member.away);
  if (!away.length) return room;
  return { ...room, members: room.members.filter((member) => !member.away), queue: [...(room.queue ?? []), ...away.map((member) => ({ ...member, seat: -1 }))] };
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

/** The host may start as soon as enough people are connected; nobody has to confirm. */
export function canStartRoom(room: RoomState) {
  return room.phase === "waiting" &&
    Number.isInteger(room.minPlayers) && room.minPlayers >= 1 &&
    Number.isInteger(room.maxPlayers) && room.maxPlayers >= room.minPlayers &&
    room.members.length >= room.minPlayers && room.members.length <= room.maxPlayers &&
    room.members.every((member) => member.connected);
}

export function getRematchRoom(room: RoomState): RoomState | null {
  return room.phase === "playing" || room.phase === "finished" ? connectedRoom(room) : null;
}

/** The host starts from character select. People who left are dropped; an unpicked character keeps the default. */
export function startFromCharacterSelect(room: RoomState): RoomState | null {
  const next = room.phase === "character-select" ? connectedRoom(room) : null;
  return next && { ...next, phase: "playing" };
}

function connectedRoom(room: RoomState): RoomState | null {
  const members = room.members.filter(({ connected }) => connected);
  if (members.length < room.minPlayers || members.length > room.maxPlayers || !members.some(({ host }) => host)) return null;
  return { ...room, members };
}

/** Only the authenticated seat can update its public cosmetics. */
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
  return { ...room, members: room.members.map((member) => member.id === playerId ? { ...member, character } : member) };
}

export function addMember(room: RoomState, member: RoomMember): RoomState {
  if (room.phase !== "waiting") throw new Error("ROOM_STARTED");
  if (room.members.length >= room.maxPlayers) throw new Error("ROOM_FULL");
  if (room.members.some((item) => item.id === member.id)) return room;
  return { ...room, members: [...room.members, member] };
}
