"use client";
import Link from "next/link";
import { policyStatus, usePolicy } from "@/core/release/client";
import { available, lockedText } from "@/core/release/policy";
import { playerCounts } from "@/core/release/player-counts";

export function ModeLink({ id, mode, className, children }: {
  id: string; mode: "create" | "local"; className: string; children: React.ReactNode;
}) {
  const policy = usePolicy();
  const modes = available(policy, id);
  // While the status itself is unknown, the room field above already says why.
  const locked = policyStatus(policy) ? "" : " · " + lockedText;
  return (mode === "local" ? modes.local : modes.max > 0)
    ? <Link className={className} href={`/play/?game=${id}&mode=${mode}`}>{children}</Link>
    : <button className={className} disabled>{children}{locked}</button>;
}

export function RoomEntry({ id }: { id: string }) {
  const policy = usePolicy();
  const { online } = available(policy, id);
  const seats = playerCounts(online);
  return <form className="detail-join" action="/play/" method="get">
    <input type="hidden" name="game" value={id} />
    <input type="hidden" name="mode" value="join" />
    <label htmlFor="room-id">ID phòng · {seats ? seats + " người" : policyStatus(policy) ?? lockedText}</label>
    <div>
      <input id="room-id" name="room" type="text" inputMode="numeric" pattern="[0-9]{4}"
        maxLength={4} autoComplete="off" required placeholder="4 số, ví dụ 0427" disabled={!online.length} />
      <button className="button primary" type="submit" disabled={!online.length}>Vào phòng</button>
    </div>
  </form>;
}

export function GameBadge({ id }: { id: string }) {
  const policy = usePolicy();
  const open = available(policy, id).keys.length > 0;
  return <span className={open ? "status-badge available" : "status-badge planned"}>{open ? "Chơi ngay" : policyStatus(policy) ?? lockedText}</span>;
}

/** Hides catalog entries the release policy has switched off; keeps them while the policy is still loading or unreachable. */
export function ReleasedOnly({ id, children }: { id: string; children: React.ReactNode }) {
  const policy = usePolicy();
  const hidden = policyStatus(policy) === null && available(policy, id).keys.length === 0;
  return hidden ? null : children;
}
