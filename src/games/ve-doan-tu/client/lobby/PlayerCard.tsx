import { useRef } from "react";
import { UserMinus, WifiSlash } from "@phosphor-icons/react";
import { SEAT_COLORS, type RoomMember } from "@/core/room/room";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import theme from "../theme/theme.module.css";
import styles from "./player-card.module.css";

/** Everyone at the table shows up as the animal of their first letter. */
export function PlayerCard({ member, seat = member.seat, self, linkDown, onKick }: {
  member: RoomMember; seat?: number; self: boolean; linkDown?: boolean; onKick?: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { id, name, host } = member;
  const away = !member.connected || member.away || (self && linkDown);
  const note = [host && "Chủ phòng", self && "Bạn"].filter(Boolean).join(" · ");
  return (
    <li className={`${styles.card} ${away ? styles.away : ""}`} style={{ "--seat": SEAT_COLORS[seat % SEAT_COLORS.length] ?? "#526073" } as React.CSSProperties}>
      <span className={styles.face}><AnimalAvatar name={name} seat={seat} size={48} /></span>
      <div className={styles.identity}>
        <strong title={name}>{name}</strong>
        {away && <small><WifiSlash weight="bold" size={16} aria-hidden="true" />Mất kết nối</small>}
      </div>
      {note && <small>{note}</small>}
      {onKick && !host && !self && <>
        <button type="button" className={styles.kick} aria-label={`Mời ${name} ra khỏi phòng`}
          title="Mời ra khỏi phòng" onClick={() => dialog.current?.showModal()}>
          <UserMinus size={20} weight="bold" aria-hidden="true" />
        </button>
        <dialog ref={dialog} className={styles.confirm} aria-label="Mời ra khỏi phòng">
          <h2>Mời {name} ra khỏi phòng?</h2>
          <p>Chỗ của người chơi này sẽ được giải phóng ngay. Họ có thể dùng mã phòng để vào lại.</p>
          <div>
            <button type="button" className={theme.button} onClick={() => dialog.current?.close()}>Hủy</button>
            <button type="button" className={`${theme.button} ${styles.remove}`} onClick={() => {
              dialog.current?.close();
              onKick(id);
            }}>Mời ra</button>
          </div>
        </dialog>
      </>}
    </li>
  );
}
