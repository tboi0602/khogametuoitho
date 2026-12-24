"use client";
import styles from "./menu.module.css";

export type Finisher = { id: string; name: string; fin: number | null; falls: number };

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** End of the course: the group's time very large, then each player's row (yours highlighted). */
export default function FinishScreen({ racers, total, selfId, onReplay, waiting, onExit, onLounge }: {
  onLounge?: () => void;
  racers: Finisher[]; total: number; selfId: string; onReplay?: () => void; waiting: boolean; onExit: () => void;
}) {
  const order = [...racers].sort((a, b) => (a.fin ?? Infinity) - (b.fin ?? Infinity));
  return (
    <div className={styles.overlay}>
      <div className={styles.main}>
        <p className={styles.kicker}>Về tới cổng</p>
        <p className={styles.time}>{clock(total)}</p>
        <ol className={styles.results}>
          {order.map((r, i) => (
            <li key={r.id} className={r.id === selfId ? styles.self : undefined}>
              <span>{i + 1}</span>
              <span className={styles.name}>{r.name}</span>
              <span>{r.fin === null ? "—" : clock(r.fin)}</span>
              <span className={styles.falls}>{r.falls} lần rơi</span>
            </li>
          ))}
        </ol>
        <nav className={styles.options}>
          {onReplay && <button className={styles.option} data-main="true" type="button" onClick={onReplay}>Chơi lại</button>}
          {waiting && <p className={styles.note}>Chờ chủ phòng bắt đầu lại…</p>}
          {onLounge && <button className={styles.option} type="button" onClick={onLounge}>Về sảnh</button>}
          <button className={styles.option} type="button" onClick={onExit}>Thoát</button>
        </nav>
      </div>
    </div>
  );
}
