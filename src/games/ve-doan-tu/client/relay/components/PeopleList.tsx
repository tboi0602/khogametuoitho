import { Check, PencilSimple } from "@phosphor-icons/react";
import { SEAT_COLORS } from "@/core/room/room";
import type { RelayPlayerRow } from "../../../logic/relay/types";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import side from "../../components/side.module.css";

/** Who has handed in this step. */
export function PeopleList({ players, selfId, awayPlayerIds }: { awayPlayerIds?: readonly string[]; players: readonly RelayPlayerRow[]; selfId: string }) {
  return (
    <aside>
      <ul className={side.players} style={{ maxHeight: "none" }} aria-label="Người chơi">
        {players.map((p) => {
          const away = !p.connected || awayPlayerIds?.includes(p.id);
          return (
            <li key={p.id} className={`${side.player} ${away ? side.away : ""}`}
              style={{ "--pencil": SEAT_COLORS[p.seat % SEAT_COLORS.length] } as React.CSSProperties}>
              <AnimalAvatar name={p.name} seat={p.seat} />
              <span className={side.name}>{p.name}{p.id === selfId ? " (bạn)" : ""}</span>
              {away ? <small className={side.offline}>Mất kết nối</small>
                : p.done ? <Check className={side.solved} size={20} weight="bold" aria-label="đã xong" />
                  : <PencilSimple size={18} weight="regular" aria-label="đang làm" />}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
