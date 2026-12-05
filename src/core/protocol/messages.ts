import type { RoomState } from "@/core/room/room";

export const PROTOCOL_VERSION = 1;

export type TankInputPayload = {
  seq: number;
  forward: boolean;
  backward: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  fire: boolean;
};

export type ProtocolMessage =
  | { type: "HELLO"; protocol: number; roomCode: string; payload: { name: string; gameId: string; resumeToken?: string } }
  | { type: "WELCOME"; protocol: number; sessionId: string; payload: { playerId: string; resumeToken: string; room: RoomState } }
  | { type: "ROOM_STATE"; protocol: number; sessionId: string; payload: RoomState }
  | { type: "SET_READY"; protocol: number; sessionId: string; payload: { ready: boolean } }
  | { type: "START"; protocol: number; sessionId: string; matchId: string; payload: { countdownMs: number; seed: number } }
  | { type: "INPUT"; protocol: number; sessionId: string; matchId: string; payload: TankInputPayload }
  | { type: "STATE"; protocol: number; sessionId: string; matchId: string; payload: { seq: number; view: unknown } }
  | { type: "PING" | "PONG"; protocol: number; sessionId: string; payload: { sentAt: number } }
  | { type: "LEAVE"; protocol: number; sessionId: string; payload: Record<string, never> }
  | { type: "ERROR"; protocol: number; sessionId?: string; payload: { code: string; message: string } };

const allowedTypes = new Set(["HELLO", "WELCOME", "ROOM_STATE", "SET_READY", "START", "INPUT", "STATE", "PING", "PONG", "LEAVE", "ERROR"]);

export function parseProtocolMessage(raw: unknown): ProtocolMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.type !== "string" || !allowedTypes.has(value.type)) return null;
  if (value.protocol !== PROTOCOL_VERSION || !value.payload || typeof value.payload !== "object") return null;
  return value as ProtocolMessage;
}
