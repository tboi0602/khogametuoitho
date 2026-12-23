import type { Levels } from "../audio/engine/settings";
import { modes, tiers, type Mode } from "../rendering/quality/tiers";
import {
  List,
  X,
  SpeakerHigh,
  SpeakerSlash,
  SignOut,
  ArrowClockwise,
  House,
} from "@phosphor-icons/react";
import type { View } from "../../logic/rules";
import styles from "./menu.module.css";
function Shortcuts({ v }: { v: View }) {
  const me = v.actors[v.me],
    hunter = v.hunter,
    waiting = hunter && !!v.hide;
  const hints = !me.alive
    ? [
        ["WASD", "Bay"],
        ["Space", "Lên"],
        ["C", "Xuống"],
        ["Shift", "Nhanh"],
      ]
    : waiting
      ? [
          ["WASD", "Di chuyển"],
          ["Shift", "Chạy"],
          ["Chuột", "Nhìn quanh"],
        ]
      : [
          ["WASD", "Di chuyển"],
          ["Shift", "Chạy"],
          ...(hunter
            ? v.night
              ? v.features.barricade
                ? [["F", "Chốt cửa"]]
                : []
              : [
                  ["Chuột phải", "Ống nhòm"],
                  ["Lăn chuột", "Thu phóng 2×–8×"],
                  ["Giữ trái", "Kéo cung"],
                ]
            : v.night
              ? [["Chuột trái", "Vồ"]]
              : [
                  ["Space", "Nhảy"],
                  ["E", "Ăn"],
                  ["Q", "Trêu"],
                  ["R", v.cooldown ? v.cooldown + "s" : "Xì hơi"],
                ]),
        ];
  return (
    <div className={styles.shortcuts}>
      {[
        ...hints,
        ...(me.alive && !waiting && (hunter || v.night) ? [["E", "Cửa"]] : []),
        ["Ctrl", "Con trỏ"],
      ].map(([key, label]) => (
        <span key={key}>
          {label}
          <kbd>{key}</kbd>
        </span>
      ))}
    </div>
  );
}
export function GameMenu({
  levels,
  changeLevels,
  quality = "auto",
  selectQuality,
  open,
  toggle,
  muted,
  mute,
  exit,
  openLounge,
  vote,
  view,
}: {
  levels?: Levels;
  changeLevels?: (l: Levels) => void;
  quality?: Mode;
  selectQuality?: (value: Mode) => void;
  open: boolean;
  toggle: () => void;
  muted: boolean;
  mute: () => void;
  exit: () => void;
  openLounge?: () => void;
  vote: () => void;
  view?: View;
}) {
  return (
    <nav className={styles.menu} aria-label="Menu trận đấu">
      <button
        aria-expanded={open}
        aria-label={open ? "Đóng menu" : "Mở menu"}
        onClick={(e) => {
          e.currentTarget.blur();
          toggle();
        }}
      >
        {open ? <X size={21} /> : <List size={21} />}
      </button>
      {open && (
        <section className={styles.panel}>
          {view?.winner && (
            <button
              className={styles.replay}
              aria-pressed={view.rematch.voted}
              onClick={(e) => {
                e.currentTarget.blur();
                vote();
              }}
            >
              <ArrowClockwise size={21} />
              {view.rematch.voted ? "Hủy đồng ý" : "Chơi lại"}
              <kbd>Enter</kbd>
            </button>
          )}
          <button aria-pressed={!muted} onClick={mute}>
            {muted ? <SpeakerSlash size={21} /> : <SpeakerHigh size={21} />}
            {muted ? "Bật âm" : "Tắt âm"}
            <kbd>M</kbd>
          </button>
          {levels && changeLevels && (
            <>
              {(["music", "effects"] as const).map((key) => (
                <label key={key} className={styles.quality}>
                  {key === "music" ? "Nhạc" : "Hiệu ứng"} · {levels[key]}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={levels[key]}
                    onChange={(e) =>
                      changeLevels({ ...levels, [key]: e.target.valueAsNumber })
                    }
                  />
                </label>
              ))}
              <label className={styles.otherSteps}>
                <input
                  type="checkbox"
                  checked={levels.others}
                  onChange={(e) =>
                    changeLevels({ ...levels, others: e.target.checked })
                  }
                />
                Bước chân xung quanh
              </label>
            </>
          )}
          <label className={styles.quality}>
            Chất lượng đồ họa
            <select
              value={quality}
              onChange={(e) => selectQuality?.(e.target.value as Mode)}
            >
              {modes.map((m) => (
                <option key={m} value={m}>
                  {m === "auto" ? "Tự động" : tiers[m].name}
                </option>
              ))}
            </select>
          </label>
          {view && <Shortcuts v={view} />}
          {openLounge && (
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                openLounge();
              }}
            >
              <House size={21} />
              Về sảnh · Cấu hình
            </button>
          )}
          <button onClick={exit}>
            <SignOut size={21} />
            Rời trận
          </button>
        </section>
      )}
    </nav>
  );
}
