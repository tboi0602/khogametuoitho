"use client";
import { playUi } from "../audio/engine";
import { QUALITIES, QUALITY_LABEL, type Quality } from "../rendering/quality";
import { PauseAudioGroup } from "./AudioControls";
import styles from "./menu.module.css";

const KEYS: [string[], string][] = [
  [["W", "A", "S", "D"], "Đi"],
  [["Shift"], "Chạy nhanh"],
  [["Space"], "Nhảy / Rướn khi bám tường"],
  [["Z"], "Ngồi xuống nhặt đồ"],
  [["Trái", "Phải"], "Giữ để cầm, nhả để thả"],
  [["F"], "Ném đồ"],
  [["E"], "Gỡ bắt giữ"],
  [["1", "3"], "Góc nhìn thứ nhất / thứ ba"],
  [["M"], "Tắt / bật âm thanh"],
  [["Esc"], "Mở menu"],
  [["F3"], "Xem FPS"],
];

/** Start and pause screen: big title and options on the left, controls and graphics on the right. */
export default function PauseMenu({
  name,
  first,
  train,
  orchard,
  museum,
  bomb,
  school,
  waitingForHost,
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
  orchard?: boolean;
  museum?: boolean;
  bomb?: boolean;
  school?: { context: string; lead: string; action: string; waiting?: string };
  waitingForHost?: boolean;
  quality: Quality;
  onQuality: (q: Quality) => void;
  onResume: () => void;
  onExit: () => void;
}) {
  return (
    <div className={styles.overlay}>
      <div className={styles.main}>
        <p className={styles.kicker}>{school?.context ?? (first ? "Lật Đật · SOLO" : "SOLO · Trận vẫn tiếp tục")}</p>
        <h2 className={styles.title}>{name}</h2>
        {school ? <p className={styles.lead}>{school.lead}</p> : first && (
          <p className={styles.lead}>
            {bomb
              ? "Giữ chuột trái hoặc phải để nhặt đá, than, gạch hoặc thùng gỗ nhỏ. Nhắm rồi nhấn F để ném gây choáng. Đồ rơi ai cũng nhặt lại được. Chạm người để truyền bom, sau đó bạn có 0,8 giây miễn nhận lại. Mỏ thu hẹp sau mỗi đợt nổ."
              : museum
              ? "Trộm dùng E lấy đồ theo đơn và giao túi tại dấu xanh. Tìm chìa chung ở hai kho phía Bắc, tầng hai, bếp, bàn ăn hoặc WC. Q đổi ngăn tủ, E kéo hoặc đóng ngăn. Giao đủ đồ rồi dùng E mở cổng Nam và chất đồ lên xe. F ném túi cho đồng đội. Camera vàng đang nghi ngờ, đỏ sẽ báo phòng. Dùng E tại tủ điện Tây Nam để ngắt camera 15 giây. Cảnh sát dùng Q bật hoặc tắt UV theo hướng chuột. Pin dùng được 12 giây, tắt là sạc. F bắt hoặc thả trộm, E nhặt túi và trả về đúng chỗ. Trộm áp sát bấm E để giành lại!"
              : orchard
              ? "Qua cổng hoặc bám rào bằng hai tay. Bấm Space để rướn, nhả rồi bấm lại hai nút chuột để bám cao hơn. Sát mép, giữ W và bấm Space để vượt rào. Chạm xoài sau nhà để hái. Cây rung sẽ gọi chó tới. Giữ Z trong bụi để núp. Mang xoài về xuồng, xoài vàng được 3 điểm. Quả rơi nhặt lại được. Đến chuồng gà nhấn E để cứu bạn."
              : train
              ? "Lấy than ở toa cuối, nhảy qua khe rồi nạp vào lò từ toa đầu. Dùng xẻng hoặc ném than để gây choáng, giữ chuột nắm người rồi bấm F để quăng. Khi chờ hồi sinh, dùng WASD để bay, rê chuột để nhìn, Space lên, Z xuống, Shift bay nhanh."
              : "Giữ hai nút chuột để bám tường. Bấm Space, nhả chuột khi vai nhô lên rồi bấm lại để bám cao hơn. Một tay rướn yếu hơn. Sát mép, giữ W và bấm Space để trèo lên. Đồ hiếm ở cờ đỏ."}
          </p>
        )}
        <nav className={styles.options}>
          {waitingForHost ? (
            <button className={styles.option} data-main="true" type="button" disabled>
              {school?.waiting ?? "Chờ chủ phòng bắt đầu…"}
            </button>
          ) : (
            <button
              className={styles.option}
              data-main="true"
              type="button"
              onClick={() => {
                playUi("click");
                onResume();
              }}
            >
              {school?.action ?? (first ? "Bắt đầu" : "Tiếp tục")}
            </button>
          )}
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
            {(school ? SCHOOL_KEYS : museum ? MUSEUM_KEYS : orchard ? ORCHARD_KEYS : KEYS).map(([keys, what]) => (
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

const SCHOOL_KEYS: typeof KEYS = [
  ...KEYS.slice(0, 3),
  [["Z"], "Ngồi thấp để trốn"],
  [["Q"], "Ngồi xuống / đứng dậy khỏi ghế"],
  [["Trái", "Phải"], "Giữ để bám tường / leo cửa sổ"],
  [["E"], "Đóng hoặc mở cửa, cửa sổ, tủ"],
  [["F"], "Bắt & khiêng về Cột Cờ · Ủi giải cứu"],
  ...KEYS.slice(-4),
];

const MUSEUM_KEYS: typeof KEYS = [
  [["W", "A", "S", "D"], "Đi bộ chậm giống NPC"],
  [["Shift"], "Chạy nhanh / Chạy ủi Cảnh sát cứu đồng đội"],
  [["Q"], "Đổi ngăn tủ, ngắm tranh hoặc bật và tắt đèn UV"],
  [["E"], "Tìm chìa, mở cửa, lấy hoặc giao đồ. Áp sát cảnh sát 2 giây để móc chìa giam"],
  [["F"], "Bắt hoặc thả trộm · Ném túi hoặc đẩy cảnh sát cứu bạn"],
  ...KEYS.slice(-4),
];

const ORCHARD_KEYS: typeof KEYS = [
  ...KEYS.slice(0,3),
  [["Chuột"], "Bấm thả xoài từng tay · Giữ để bám"],
  [["Z"], "Núp trong bụi hoa"],
  [["Chuột phải"], "Hàng xóm soi đèn tìm người núp"],
  [["F"], "Đẩy hàng xóm / Ném dép vào trộm"],
  [["E"], "Cứu bạn / Đặt bẫy · Bấm 20 lần khi bị nắm"],
  ...KEYS.slice(-4),
];
