import { SEAT_COLORS } from "@/core/room/room";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import styles from "./player-card.module.css";

/** Everyone at the table shows up as the animal of their first letter. */
export function PlayerCard({ seat, name, note, away }: { seat: number; name: string; note?: string; away?: boolean }) {
  return (
    <li className={`${styles.card} ${away ? styles.away : ""}`} style={{ "--seat": SEAT_COLORS[seat % SEAT_COLORS.length] ?? "#526073" } as React.CSSProperties}>
      <AnimalAvatar name={name} seat={seat} size={48} />
      <strong>{name}</strong>
      {note && <small>{note}</small>}
    </li>
  );
}
