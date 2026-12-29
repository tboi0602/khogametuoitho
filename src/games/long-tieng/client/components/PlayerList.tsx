import { Crown, MicrophoneSlash, MicrophoneStage, WifiSlash } from "@phosphor-icons/react";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import type { DubView } from "../../logic/types";
import styles from "../game.module.css";

/** Everyone in the room, with their roles and how many of their lines are recorded. */
export function PlayerList({ view, online }: { view: DubView; online: readonly string[] }) {
  const roleNames = (id: string) => Object.entries(view.roleOwners).filter(([, owners]) => owners.includes(id))
    .map(([role]) => view.roles.find(r => r.id === role)?.name).filter(Boolean).join(", ");
  const pickedFor = (id: string) => Object.entries(view.picks ?? {}).filter(([role, owner]) => owner === id && view.lines.some(l => l.role === role))
    .map(([role]) => view.roles.find(r => r.id === role)?.name).filter(Boolean).join(", ");
  return <div className={styles.players}>
    <h2>Người chơi</h2>
    {view.players.map(player => {
      const lines = view.lines.filter(l => view.assignment[l.id] === player.id);
      const done = lines.filter(l => view.takes[l.id]).length;
      const away = !online.includes(player.id);
      return <div key={player.id} className={styles.player} data-away={away || undefined}>
        <AnimalAvatar name={player.name} seat={player.seat} size={38} />
        <div>
          <strong>{player.name} {player.id === view.hostId && <Crown size={14} weight="fill" aria-label="Chủ phòng" />}</strong>
          <small>{away ? <><WifiSlash size={12} /> Mất kết nối</> : view.phase === "pack" && view.ready?.[player.id] === false ? <><MicrophoneSlash size={12} /> Chưa cho phép micro</> : view.phase === "pack" ? (pickedFor(player.id) ? "Được giao: " + pickedFor(player.id) : player.id === view.hostId ? "Đang chuẩn bị clip" : "Đang chờ") : roleNames(player.id) || "Không có vai"}</small>
        </div>
        {view.phase !== "pack" && lines.length > 0 && <span className={styles.count} data-done={done === lines.length || undefined}><MicrophoneStage size={14} weight="fill" />{done}/{lines.length}</span>}
      </div>;
    })}
  </div>;
}
