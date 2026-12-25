import type { Transport } from "../network/transport";
import { PROTOCOL_VERSION } from "../protocol/messages";
import { disconnectRoomMember } from "./round-queue";
import type { RoomState } from "./room";

/** Lives only on the host, for one room. A kick revokes the seat, not future manual joins. */
export function createLobbyKick(
  hostId: string, guests: Map<string, Transport>, tokens: Map<string, string>,
  cancelGrace: (id: string) => void, broadcast: (room: RoomState) => void,
) {
  const revoked = new Set<string>();
  const removed = new WeakSet<Transport>();

  function dismiss(channel: Transport, sessionId: string) {
    removed.add(channel);
    channel.send({
      type: "ERROR", protocol: PROTOCOL_VERSION, sessionId,
      payload: { code: "KICKED", message: "Chủ phòng đã mời bạn ra khỏi phòng." },
    });
    // Give the final message time to leave the data channel.
    setTimeout(() => channel.close(), 250);
  }

  function kick(room: RoomState, id: string) {
    if (room.phase !== "waiting" || !room.members.some(m => m.id === hostId && m.host && m.connected)) return;
    const target = [...room.members, ...(room.queue ?? [])].find(m => m.id === id);
    if (!target || target.host || id === hostId) return;
    cancelGrace(id);
    for (const [token, owner] of tokens) {
      if (owner !== id) continue;
      tokens.delete(token);
      revoked.add(token);
    }
    const channel = guests.get(id);
    guests.delete(id);
    if (channel) dismiss(channel, room.sessionId);
    broadcast(disconnectRoomMember(room, id));
  }

  function reject(channel: Transport, sessionId: string, rejoin?: string) {
    if (removed.has(channel)) return true;
    if (!rejoin || !revoked.has(rejoin)) return false;
    dismiss(channel, sessionId);
    return true;
  }

  return { kick, reject };
}
