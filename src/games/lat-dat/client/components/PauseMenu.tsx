"use client";
import { QUALITIES, QUALITY_LABEL, type Quality } from "../rendering/quality";
import styles from "./menu.module.css";

const KEYS: [string[], string][] = [
  [["W", "A", "S", "D"], "Đi"],
  [["Space"], "Nhảy"],
  [["Chuột"], "Nhìn — nhìn lên để giơ tay"],
  [["Trái", "Phải"], "Giữ để cầm, nhả để thả"],
  [["Rê chuột"], "Vung món đang cầm"],
  [["F"], "Ném món vừa nhặt"],
  [["E"], "Thoát khi bị giữ"],
  [["Esc"], "Mở menu"],
  [["F3"], "Xem FPS"],
];

/** Start and pause screen: big title and options on the left, controls and graphics on the right. */
export default function PauseMenu({
  name,
  first,
  quality,
  onQuality,
  onResume,
  onExit,
  onLounge,
}: {
  onLounge?: () => void;
  name: string;
  first: boolean;
  quality: Quality;
  onQuality: (q: Quality) => void;
  onResume: () => void;
  onExit: () => void;
}) {
  return (
    <div className={styles.overlay}>
      <div className={styles.main}>
        <p className={styles.kicker}>{first ? "Lật Đật · SOLO" : "SOLO · Trận vẫn tiếp tục"}</p>
        <h2 className={styles.title}>{name}</h2>
        {first && (
          <p className={styles.lead}>
            Đến kho giữa đảo, giữ chuột lấy đồ rồi nhấn F ném vào tủ kính. Kính vỡ, ai cũng có thể lấy món bên trong.
          </p>
        )}
        <nav className={styles.options}>
          <button className={styles.option} data-main="true" type="button" onClick={onResume}>
            {first ? "Bắt đầu" : "Tiếp tục"}
          </button>
          {onLounge && (
            <button className={styles.option} type="button" onClick={onLounge}>
              Về sảnh
            </button>
          )}
          <button className={styles.option} type="button" onClick={onExit}>
            Thoát
          </button>
        </nav>
      </div>
      <aside className={styles.side}>
        <div className={styles.group}>
          <p className={styles.label}>Đồ hoạ</p>
          <div className={styles.pills} role="group" aria-label="Đồ hoạ">
            {QUALITIES.map((q) => (
              <button key={q} type="button" aria-pressed={quality === q} onClick={() => onQuality(q)}>
                {QUALITY_LABEL[q]}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.group}>
          <p className={styles.label}>Điều khiển</p>
          <dl className={styles.keys}>
            {KEYS.map(([keys, what]) => (
              <div key={what}>
                <dt>
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>
    </div>
  );
}
