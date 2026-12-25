import type { RoomMember, RoomState } from "./room";

export function enqueueForNextRound(room: RoomState, member: RoomMember): RoomState {
  if (room.phase !== "playing") throw new Error("ROOM_NOT_PLAYING");
  const queue = room.queue ?? [];
  if (room.members.some(item => item.id === member.id) || queue.some(item => item.id === member.id)) return room;
  if (queue.length >= room.maxPlayers) throw new Error("QUEUE_FULL");
  return { ...room, queue: [...queue, { ...member, seat: -1, host: false, connected: true }] };
}

// Host calls this only at the next-round boundary, never when someone arrives. `open: false` only drops people who left.
export function admitQueue(room: RoomState, open = true): { room: RoomState; admitted: RoomMember[] } {
  if (room.phase !== "playing" && room.phase !== "finished") return { room, admitted: [] };
  const members = room.members.filter(member => member.connected);
  const taken = new Set(members.map(member => member.seat));
  const admitted: RoomMember[] = [];
  const queue: RoomMember[] = [];
  for (const member of room.queue ?? []) {
    if (!member.connected) continue;
    if (member.away) { queue.push(member); continue; }
    const seat = Array.from({ length: room.maxPlayers }, (_, index) => index).find(index => !taken.has(index));
    if (!open || seat === undefined) { queue.push(member); continue; }
    const next = { ...member, seat };
    taken.add(seat); members.push(next); admitted.push(next);
  }
  if (!admitted.length && members.length === room.members.length && queue.length === (room.queue?.length ?? 0) && members.every((member, index) => member === room.members[index]) && queue.every((member, index) => member === room.queue?.[index])) return { room, admitted };
  return { room: { ...room, members, queue }, admitted };
}

export function disconnectRoomMember(room: RoomState, playerId: string): RoomState {
  return { ...room,
    members: room.phase === "waiting" ? room.members.filter(member => member.id !== playerId) : room.members.map(member => member.id === playerId ? { ...member, connected: false, away: false } : member),
    queue: room.queue?.filter(member => member.id !== playerId),
  };
}
