import { CaretDown, CaretUp, CrownSimple, User } from "@phosphor-icons/react";
import type { Player } from "@/core/game/contracts";
import s from "./roster.module.css";

type Props = {
  players: readonly (Player & { host?: boolean })[];
  id: string;
  room?: string;
  map?: string;
  capacity?: number;
  open: boolean;
  onToggle(): void;
};

export default function RoomRoster({players, id, room, capacity, map, open, onToggle}: Props) {
  const count = capacity ? `${players.length}/${capacity}` : players.length;
  return <aside className={s.rail} aria-label="Thông tin phòng">
    {room && <header><strong>Sảnh phòng tranh</strong><small>Phòng {room} · {map}</small></header>}
    <div className={s.roster}>
      <button aria-expanded={open} onClick={onToggle}>
        Người chơi <b>{count}</b>{open ? <CaretUp /> : <CaretDown />}
      </button>
      {open && <ul>{players.map(p => <li key={p.id} data-me={p.id === id}>
        <User /><span>{p.name}{p.id === id && " (Bạn)"}</span>{p.host && <CrownSimple aria-label="Chủ phòng" weight="fill" />}
      </li>)}</ul>}
    </div>
  </aside>;
}
