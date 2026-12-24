"use client";
import { QUALITIES, QUALITY_LABEL, type Quality } from "../rendering/quality";
import styles from "./menu.module.css";

const KEYS: [string[], string][] = [
  [["W", "A", "S", "D"], "Đi"],
  [["Space"], "Nhảy"],
  [["Chuột"], "Nhìn — nhìn lên để giơ tay"],
  [["Trái"], "Giữ để bám tay trái"],
  [["Phải"], "Giữ để bám tay phải"],
  [["Kéo xuống"], "Đu người lên khi đang bám"],
  [["E"], "Thoát khi bị giữ"],
  [["Esc"], "Tạm dừng"],
  [["F3"], "Xem FPS"],
];

/** Start and pause screen: big title and options on the left, controls and graphics on the right. */
export default function PauseMenu({ name, first, quality, onQuality, onResume, onRespawn, onExit, onLounge }: {
  onLounge?: () => void;
  name: string; first: boolean; quality: Quality; onQuality: (q: Quality) => void; onResume: () => void; onRespawn: () => void; onExit: () => void;
}) {
  return (
    <div className={styles.overlay}>
      <div className={styles.main}>
        <p className={styles.kicker}>{first ? "Lật Đật" : "Tạm dừng"}</p>
        <h2 className={styles.title}>{name}</h2>
        {first && <p className={styles.lead}>Đưa cả nhóm tới cổng ở cuối đảo. Rơi xuống thì quay lại cờ gần nhất.</p>}
        <nav className={styles.options}>
          <button className={styles.option} data-main="true" type="button" onClick={onResume}>{first ? "Bắt đầu" : "Tiếp tục"}</button>
          {!first && <button className={styles.option} type="button" onClick={onRespawn}>Về cờ gần nhất</button>}
          {onLounge && <button className={styles.option} type="button" onClick={onLounge}>Về sảnh</button>}
          <button className={styles.option} type="button" onClick={onExit}>Thoát</button>
        </nav>
      </div>
      <aside className={styles.side}>
        <div className={styles.group}>
          <p className={styles.label}>Đồ hoạ</p>
          <div className={styles.pills} role="group" aria-label="Đồ hoạ">
            {QUALITIES.map((q) => (
              <button key={q} type="button" aria-pressed={quality === q} onClick={() => onQuality(q)}>{QUALITY_LABEL[q]}</button>
            ))}
          </div>
        </div>
        <div className={styles.group}>
          <p className={styles.label}>Điều khiển</p>
          <dl className={styles.keys}>
            {KEYS.map(([keys, what]) => (
              <div key={what}><dt>{keys.map((k) => <kbd key={k}>{k}</kbd>)}</dt><dd>{what}</dd></div>
            ))}
          </dl>
        </div>
      </aside>
    </div>
  );
}
