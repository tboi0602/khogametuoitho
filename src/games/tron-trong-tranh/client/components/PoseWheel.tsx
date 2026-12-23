import { poses } from "../../logic/doll";
import { pages, sectors } from "../controls/pose-wheel";
import s from "./pose-wheel.module.css";

const pageLabels = ["Cơ bản & Bám", "Biến hình khối", "Sáng tạo & Tượng"];
// poses.webp is laid out as 6 columns x 4 rows (24 pose thumbnails).
const cols = 6;
const rows = 4;

export default function PoseWheel({
  page,
  selection,
}: {
  page: number;
  selection: number;
  climbing?: boolean;
}) {
  return (
    <section aria-label="Chọn tư thế" className={s.layer}>
      <div className={s.ring}>
        {Array.from({ length: sectors }, (_, i) => {
          const index = page * sectors + i + 1,
            angle = (i * 2 * Math.PI) / sectors;
          if (index >= poses.length) return null;
          const col = (index - 1) % cols;
          const row = Math.floor((index - 1) / cols);
          return (
            <div
              className={s.item}
              key={index}
              data-active={selection === index}
              style={{
                left: 50 + 36.5 * Math.sin(angle) + "%",
                top: 50 - 36.5 * Math.cos(angle) + "%",
              }}
            >
              <i
                style={{
                  backgroundPosition:
                    (col * 100) / (cols - 1) +
                    "% " +
                    (row * 100) / (rows - 1) +
                    "%",
                }}
              />
              <span>{poses[index]}</span>
            </div>
          );
        })}
        <div className={s.center} data-active={selection === 0}>
          <small>
            {page + 1} / {pages} · {pageLabels[page] ?? ""}
          </small>
          <strong>{selection ? poses[selection] : "× Bỏ dáng"}</strong>
        </div>
      </div>
      <p>Rê chuột chọn · Nhấp trái hoặc cuộn để đổi 3 trang · Thả R chốt dáng</p>
    </section>
  );
}
