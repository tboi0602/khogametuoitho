import type { RoomMember } from "@/core/room/room";

export function RoundQueueList({ members, playerId }: { members: readonly RoomMember[]; playerId: string }) {
  if (!members.length) return null;
  return <section aria-label="Hàng đợi vòng kế tiếp"><h2>Hàng đợi · {members.length} người</h2><div className="member-list">{members.map((member, index) => <div className="member" key={member.id}><span className="avatar">{index + 1}</span><div><strong>{member.name}{member.id === playerId ? " (Bạn)" : ""}</strong><span>{member.ready ? "Sẵn sàng · vào khi có ghế ở vòng kế tiếp" : "Chưa sẵn sàng"}</span></div></div>)}</div></section>;
}
