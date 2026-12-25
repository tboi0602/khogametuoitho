import type { RoomState } from "@/core/room/room";
import type { Player } from "@/core/game/contracts";
import type { VoiceSignal } from "@/core/voice/voice-signal";

export const PROTOCOL_VERSION = 2;

export type ProtocolMessage =
  | { type: "ROOM_LOOKUP"; protocol: number; roomCode: string; payload: Record<string, never> }
  | { type: "ROOM_GAME"; protocol: number; roomCode: string; payload: { gameId: string } }
  | { type: "HELLO"; protocol: number; roomCode: string; payload: { name: string; gameId: string; character?: string; resumeToken?: string; rejoin?: string; remembered?: string } }
  | { type: "WELCOME"; protocol: number; sessionId: string; payload: { playerId: string; resumeToken: string; room: RoomState } }
  | { type: "ROOM_STATE"; protocol: number; sessionId: string; payload: RoomState }
  | { type: "SET_APPEARANCE"; protocol: number; sessionId: string; payload: { appearance: unknown } }
  | { type: "SET_CHARACTER"; protocol: number; sessionId: string; payload: { character: string } }
  | { type: "START"; protocol: number; sessionId: string; matchId: string; payload: { countdownMs: number; seed: number } }
  | { type: "ROUND_JOIN"; protocol: number; sessionId: string; matchId: string; payload: { seed: number; players: Player[] } }
  | { type: "GAME_ACTION" | "GAME_SYNC"; protocol: number; sessionId: string; matchId: string; payload: unknown }
  | { type: "GAME_STATE"; protocol: number; sessionId: string; matchId: string; payload: { seq: number; view: unknown } }
  | { type: "PING" | "PONG"; protocol: number; sessionId: string; matchId: string; payload: { sentAt: number } }
  | { type: "VOICE"; protocol: number; sessionId: string; to: string; from?: string; payload: VoiceSignal }
  | { type: "HOST_AWAY"; protocol: number; sessionId: string; payload: { away: boolean } }
  | { type: "LEAVE"; protocol: number; sessionId: string; payload: Record<string, never> }
  | { type: "ERROR"; protocol: number; sessionId?: string; payload: { code: string; message: string } };

const allowedTypes = new Set(["ROOM_LOOKUP", "ROOM_GAME", "HELLO", "WELCOME", "ROOM_STATE", "SET_APPEARANCE", "SET_CHARACTER", "START", "ROUND_JOIN", "GAME_ACTION", "GAME_STATE", "GAME_SYNC", "PING", "PONG", "VOICE", "HOST_AWAY", "LEAVE", "ERROR"]);

export function parseProtocolMessage(raw: unknown): ProtocolMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.type !== "string" || !allowedTypes.has(value.type)) return null;
  if (value.protocol !== PROTOCOL_VERSION) return null;
  if (value.type !== "GAME_ACTION" && (!value.payload || typeof value.payload !== "object")) return null;
  if (value.type === "ROUND_JOIN") {
    const payload = value.payload as { seed?: number; players?: Player[] };
    if (typeof value.sessionId !== "string" || !value.sessionId || typeof value.matchId !== "string" || !value.matchId || !Number.isSafeInteger(payload.seed)) return null;
    if (!Array.isArray(payload.players) || payload.players.length < 1 || payload.players.length > 10) return null;
    if (!payload.players.every(p => p && typeof p.id === "string" && !!p.id && typeof p.name === "string" && Number.isInteger(p.seat) && p.seat >= 0 && p.seat < 10)) return null;
    if (new Set(payload.players.map(p => p.id)).size !== payload.players.length || new Set(payload.players.map(p => p.seat)).size !== payload.players.length) return null;
  }
  return value as ProtocolMessage;
}
