import { SEAT_COLORS } from "@/core/room/room";
import styles from "./pencil.module.css";

/** Everyone at the table is a pencil in their own colour. */
export function Pencil({ seat, name, note, away }: { seat: number; name: string; note?: string; away?: boolean }) {
  return (
    <li className={`${styles.pencil} ${away ? styles.away : ""}`} style={{ "--pencil": SEAT_COLORS[seat % SEAT_COLORS.length] ?? "#526073" } as React.CSSProperties}>
      <span className={styles.eraser} aria-hidden="true" />
      <span className={styles.shaft}>
        <span className={styles.label}><strong>{name}</strong>{note && <small>{note}</small>}</span>
      </span>
      <span className={styles.tip} aria-hidden="true" />
    </li>
  );
}
