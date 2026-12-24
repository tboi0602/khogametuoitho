import type { RoomMember } from "@/core/room/room";

export function RoundQueueList({ members, playerId, next = "vòng" }: { members: readonly RoomMember[]; playerId: string; next?: "vòng" | "trận" }) {
  if (!members.length) return null;
  return <section aria-label={`Hàng đợi ${next} kế tiếp`}><h2>Hàng đợi · {members.length} người</h2><div className="member-list">{members.map((member, index) => <div className="member" key={member.id}><span className="avatar">{index + 1}</span><div><strong>{member.name}{member.id === playerId ? " (Bạn)" : ""}</strong><span>{`Tự vào khi có ghế ở ${next} kế tiếp`}</span></div></div>)}</div></section>;
}
