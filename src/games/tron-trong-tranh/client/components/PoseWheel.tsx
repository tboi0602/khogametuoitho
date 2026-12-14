import { poses } from "../../logic/doll";
import { pages, sectors } from "../controls/pose-wheel";
import s from "./pose-wheel.module.css";

export default function PoseWheel({
  page,
  selection,
}: {
  page: number;
  selection: number;
}) {
  return (
    <section aria-label="Chọn tư thế" className={s.layer}>
      <div className={s.ring}>
        {Array.from({ length: sectors }, (_, i) => {
          const index = page * sectors + i + 1,
            angle = (i * 2 * Math.PI) / sectors;
          return (
            <div
              className={s.item}
              key={index}
              data-active={selection === index}
              style={{
                left: 50 + 36 * Math.sin(angle) + "%",
                top: 50 - 36 * Math.cos(angle) + "%",
              }}
            >
              <i
                style={{
                  backgroundPosition:
                    (((index - 1) % 4) * 100) / 3 +
                    "% " +
                    (Math.floor((index - 1) / 4) * 100) / 3 +
                    "%",
                }}
              />
              <span>{poses[index]}</span>
            </div>
          );
        })}
        <div className={s.center} data-active={selection === 0}>
          <small>
            {page + 1} / {pages}
          </small>
          <strong>{selection ? poses[selection] : "× Bỏ dáng"}</strong>
        </div>
      </div>
      <p>Rê chuột chọn · Nhấp trái đổi trang · Thả R chốt dáng</p>
    </section>
  );
}
