"use client";
import { playUi } from "../audio/engine";
import { QUALITIES, QUALITY_LABEL, type Quality } from "../rendering/quality";
import { PauseAudioGroup } from "./AudioControls";
import styles from "./menu.module.css";

const KEYS: [string[], string][] = [
  [["W", "A", "S", "D"], "Đi"],
  [["Shift"], "Chạy nhanh"],
  [["Space"], "Nhảy"],
  [["Z"], "Ngồi xuống nhặt đồ"],
  [["Chuột"], "Nhìn — nhìn lên để giơ tay"],
  [["Trái", "Phải"], "Giữ để cầm, nhả để thả"],
  [["Rê chuột"], "Vung món đang cầm"],
  [["F"], "Ném đồ hoặc phá kính"],
  [["E"], "Thoát khi bị giữ"],
  [["M"], "Tắt / bật âm thanh"],
  [["Esc"], "Mở menu"],
  [["F3"], "Xem FPS"],
];

/** Start and pause screen: big title and options on the left, controls and graphics on the right. */
export default function PauseMenu({
  name,
  first,
  train,
  quality,
  onQuality,
  onResume,
  onExit,
  onLounge,
}: {
  onLounge?: () => void;
  name: string;
  first: boolean;
  train: boolean;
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
            {train
              ? "Nhặt than ở toa cuối, nhấn Space nhảy qua khe. Đứng trên toa đầu rồi ném, thả hoặc đưa than vào lò để ghi điểm. Xẻng và than ném trúng làm đối thủ choáng. Giữ chuột nắm người rồi nhấn F để quăng. Rơi khỏi tàu hoặc đi sâu vào lò sẽ hồi sinh sau 10 giây."
              : "Nhảy qua vực, ngẩng lên và giữ hai nút chuột để bám mép. Giữ W rồi cúi nhìn để leo. Đồ hiếm ở cờ đỏ, có thể nhặt ngay."}
          </p>
        )}
        <nav className={styles.options}>
          <button
            className={styles.option}
            data-main="true"
            type="button"
            onClick={() => {
              playUi("click");
              onResume();
            }}
          >
            {first ? "Bắt đầu" : "Tiếp tục"}
          </button>
          {onLounge && (
            <button
              className={styles.option}
              type="button"
              onClick={() => {
                playUi("click");
                onLounge();
              }}
            >
              Về sảnh
            </button>
          )}
          <button
            className={styles.option}
            type="button"
            onClick={() => {
              playUi("click");
              onExit();
            }}
          >
            Thoát
          </button>
        </nav>
      </div>
      <aside className={styles.side}>
        <PauseAudioGroup />
        <div className={styles.group}>
          <p className={styles.label}>Đồ hoạ</p>
          <div className={styles.pills} role="group" aria-label="Đồ hoạ">
            {QUALITIES.map((q) => (
              <button
                key={q}
                type="button"
                aria-pressed={quality === q}
                onClick={() => {
                  playUi("pop");
                  onQuality(q);
                }}
              >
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
                <dd>{train && keys[0] === "F" ? "Ném đồ hoặc đẩy khi tay trống" : what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>
    </div>
  );
}
