import { PaintBrush, SlidersHorizontal, Play } from "@phosphor-icons/react";
import { mapInfo } from "../../logic/maps/catalog";
import type { settings } from "../../logic/settings";
import { clock } from "./clock";
import s from "./lounge-map.module.css";

type Props = {
  config: ReturnType<typeof settings>;
  host: boolean;
  missing: number;
  starting: boolean;
  error: string;
  configure(): void;
  paint(): void;
  start(): void;
};

export function LoungeMap({
  config,
  host,
  missing,
  starting,
  error,
  configure,
  paint,
  start,
}: Props) {
  const map = mapInfo(config.map);
  return (
    <section className={s.card} aria-label="Trận sắp tới">
      <button
        className={s.cover}
        onClick={configure}
        style={{
          backgroundImage: `linear-gradient(0deg,#0b1b34f5,transparent 90%),url(/games/tron-trong-tranh/maps/${map.value}.webp)`,
        }}
      >
        <span>{host ? "Chọn bản đồ" : "Bản đồ sắp chơi"}</span>
        <strong>{map.label}</strong>
        <SlidersHorizontal weight="bold" />
      </button>
      <div className={s.times}>
        <span>
          Tô màu <b>{clock(config.hide)}</b>
        </span>
        <span>
          Đi tìm <b>{clock(config.seek)}</b>
        </span>
      </div>
      <div className={s.actions}>
        <button
          onClick={paint}
          aria-label="Tô nhân vật (F)"
          title="Tô nhân vật (F)"
        >
          <PaintBrush weight="fill" /> <span>Tô nhân vật</span>
          <kbd>F</kbd>
        </button>
        {host ? (
          <button
            className={s.start}
            onClick={start}
            disabled={starting || missing > 0}
          >
            {missing > 0 ? (
              `Chờ thêm ${missing} người`
            ) : starting ? (
              "Đang vào trận…"
            ) : (
              <>
                <Play weight="fill" />
                Chọn vai
              </>
            )}
          </button>
        ) : (
          <button onClick={configure}>Xem luật chơi</button>
        )}
      </div>
      {error && <small role="alert">{error}</small>}
    </section>
  );
}
