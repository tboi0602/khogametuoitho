import { parsePartyState, type PartyState } from "./party-state";

/** Party messages share the room channel but never reach a game room's parser. */
export const PARTY_PROTOCOL = 1;
/** What a party host answers to `ROOM_LOOKUP`, so the home page's code box finds it too. */
export const PARTY_ROOM_KIND = "party";

export type PartyMessage =
  | { type: "PARTY_HELLO"; protocol: number; code: string; payload: { name: string } }
  | { type: "PARTY_WELCOME"; protocol: number; payload: { memberId: string; state: PartyState } }
  | { type: "PARTY_STATE"; protocol: number; payload: { state: PartyState } }
  | { type: "PARTY_LEAVE"; protocol: number; payload: Record<string, never> }
  | { type: "PARTY_CLOSED"; protocol: number; payload: { message: string } };

export function partyMessage<T extends PartyMessage["type"]>(type: T, payload: Extract<PartyMessage, { type: T }>["payload"], extra: Record<string, unknown> = {}) {
  return { type, protocol: PARTY_PROTOCOL, ...extra, payload } as Extract<PartyMessage, { type: T }>;
}

export function parsePartyMessage(raw: unknown): PartyMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (value.protocol !== PARTY_PROTOCOL || typeof value.type !== "string" || !value.payload || typeof value.payload !== "object") return null;
  const payload = value.payload as Record<string, unknown>;
  switch (value.type) {
    case "PARTY_HELLO":
      return typeof value.code === "string" && typeof payload.name === "string" && payload.name.length <= 200 ? value as PartyMessage : null;
    case "PARTY_WELCOME": {
      const state = parsePartyState(payload.state);
      return state && typeof payload.memberId === "string" && state.members.some((member) => member.id === payload.memberId)
        ? { type: "PARTY_WELCOME", protocol: PARTY_PROTOCOL, payload: { memberId: payload.memberId, state } } : null;
    }
    case "PARTY_STATE": {
      const state = parsePartyState(payload.state);
      return state ? { type: "PARTY_STATE", protocol: PARTY_PROTOCOL, payload: { state } } : null;
    }
    case "PARTY_LEAVE":
      return value as PartyMessage;
    case "PARTY_CLOSED":
      return typeof payload.message === "string" ? { type: "PARTY_CLOSED", protocol: PARTY_PROTOCOL, payload: { message: payload.message.slice(0, 200) } } : null;
    default:
      return null;
  }
}
