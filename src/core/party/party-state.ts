// The shared room ("phòng chung"): friends gather first, then the host picks a game and
// everyone moves into that game's own room together. This file holds the pure state;
// `party-session.ts` runs it over the usual P2P room channel.
import { getGame, type GameId } from "@/games/catalog";

/** The biggest game room holds 10 people, so a bigger group could never play together. */
export const PARTY_MAX = 10;

export type PartyMember = { id: string; name: string; host: boolean; connected: boolean };

/** A game the host has opened for the group: guests follow it into that game's room. */
export type PartyLaunch = { launchId: string; gameId: GameId; room: string };

export type PartyState = {
  code: string;
  sessionId: string;
  members: PartyMember[];
  /** The game the host is looking at, so guests see the choice before it starts. */
  picked: GameId | null;
  launch: PartyLaunch | null;
};

export function cleanPartyName(value: string) {
  return value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
}

export function openParty(code: string, sessionId: string, hostId: string, hostName: string): PartyState {
  return { code, sessionId, members: [{ id: hostId, name: cleanPartyName(hostName) || "Chủ phòng", host: true, connected: true }], picked: null, launch: null };
}

export function addPartyMember(state: PartyState, id: string, name: string): PartyState {
  if (state.members.some((member) => member.id === id)) return state;
  if (state.members.length >= PARTY_MAX) throw new Error("PARTY_FULL");
  return { ...state, members: [...state.members, { id, name: cleanPartyName(name) || "Khách", host: false, connected: true }] };
}

export function removePartyMember(state: PartyState, id: string): PartyState {
  const member = state.members.find((item) => item.id === id);
  if (!member || member.host) return state;
  return { ...state, members: state.members.filter((item) => item.id !== id) };
}

export function pickPartyGame(state: PartyState, gameId: string | null): PartyState {
  const game = gameId === null ? null : getGame(gameId);
  if (gameId !== null && !game) return state;
  const picked = game?.id ?? null;
  return picked === state.picked ? state : { ...state, picked };
}

export function launchPartyGame(state: PartyState, launchId: string, gameId: GameId, room: string): PartyState {
  return { ...state, picked: gameId, launch: { launchId, gameId, room } };
}

/** The host came back to the shared room, so the game room is closed. */
export function endPartyGame(state: PartyState): PartyState {
  return state.launch ? { ...state, launch: null } : state;
}

const isText = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max;

/** Guests check what the host sends before drawing it. */
export function parsePartyState(raw: unknown): PartyState | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (!isText(value.code, 8) || !isText(value.sessionId, 80) || !Array.isArray(value.members)) return null;
  if (value.members.length < 1 || value.members.length > PARTY_MAX) return null;
  const members: PartyMember[] = [];
  for (const item of value.members) {
    if (!item || typeof item !== "object") return null;
    const member = item as Record<string, unknown>;
    if (!isText(member.id, 80) || typeof member.name !== "string") return null;
    members.push({ id: member.id, name: cleanPartyName(member.name) || "Khách", host: member.host === true, connected: member.connected !== false });
  }
  if (members.filter((member) => member.host).length !== 1 || new Set(members.map((member) => member.id)).size !== members.length) return null;
  const picked = typeof value.picked === "string" ? getGame(value.picked)?.id ?? null : null;
  let launch: PartyLaunch | null = null;
  if (value.launch && typeof value.launch === "object") {
    const item = value.launch as Record<string, unknown>;
    const game = typeof item.gameId === "string" ? getGame(item.gameId) : undefined;
    if (!game || !isText(item.launchId, 80) || typeof item.room !== "string" || !/^[0-9]{4}$/.test(item.room)) return null;
    launch = { launchId: item.launchId, gameId: game.id, room: item.room };
  }
  return { code: value.code, sessionId: value.sessionId, members, picked, launch };
}
