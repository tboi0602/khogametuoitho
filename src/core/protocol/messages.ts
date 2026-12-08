import type { RoomState } from "@/core/room/room";

export const PROTOCOL_VERSION = 2;

export type ProtocolMessage =
  | { type: "HELLO"; protocol: number; roomCode: string; payload: { name: string; gameId: string; character?: string; resumeToken?: string } }
  | { type: "WELCOME"; protocol: number; sessionId: string; payload: { playerId: string; resumeToken: string; room: RoomState } }
  | { type: "ROOM_STATE"; protocol: number; sessionId: string; payload: RoomState }
  | { type: "SET_READY"; protocol: number; sessionId: string; payload: { ready: boolean } }
  | { type: "SET_CHARACTER"; protocol: number; sessionId: string; payload: { character: string } }
  | { type: "START"; protocol: number; sessionId: string; matchId: string; payload: { countdownMs: number; seed: number } }
  | { type: "GAME_ACTION" | "GAME_SYNC"; protocol: number; sessionId: string; matchId: string; payload: unknown }
  | { type: "GAME_STATE"; protocol: number; sessionId: string; matchId: string; payload: { seq: number; view: unknown } }
  | { type: "PING" | "PONG"; protocol: number; sessionId: string; payload: { sentAt: number } }
  | { type: "LEAVE"; protocol: number; sessionId: string; payload: Record<string, never> }
  | { type: "ERROR"; protocol: number; sessionId?: string; payload: { code: string; message: string } };

const allowedTypes = new Set(["HELLO", "WELCOME", "ROOM_STATE", "SET_READY", "SET_CHARACTER", "START", "GAME_ACTION", "GAME_STATE", "GAME_SYNC", "PING", "PONG", "LEAVE", "ERROR"]);

export function parseProtocolMessage(raw: unknown): ProtocolMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.type !== "string" || !allowedTypes.has(value.type)) return null;
  if (value.protocol !== PROTOCOL_VERSION) return null;
  if (value.type !== "GAME_ACTION" && (!value.payload || typeof value.payload !== "object")) return null;
  return value as ProtocolMessage;
}
