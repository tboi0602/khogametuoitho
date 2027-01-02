"use client";

import { ArrowsIn, ArrowsOut, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { CONTROL_SCHEMES, type ControlScheme } from "../controls/input";
import type { CameraPreset } from "../rendering/chase-camera";
import s from "./menu.module.css";

/**
 * Full-screen directional-blur pause & instructions overlay matching Lật Đật's PauseMenu.
 * Pressing ESC toggles this screen cleanly without clunky dialog chrome.
 */
export function PauseMenu({
  courseName,
  statusSummary,
  volume,
  muted,
  cameraPreset,
  fullscreen,
  onVolumeChange,
  onToggleMute,
  onCameraPresetChange,
  onToggleFullscreen,
  schemes,
  playerNames,
  slapEnabled,
  isLocal,
  canRematch,
  rematching,
  onResume,
  onRematch,
  onExit,
}: {
  courseName: string;
  statusSummary?: readonly string[];
  volume: number;
  muted: boolean;
  cameraPreset: CameraPreset;
  fullscreen: boolean;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onToggleFullscreen: () => void;
  schemes: readonly ControlScheme[];
  playerNames: readonly string[];
  slapEnabled: boolean;
  isLocal: boolean;
  canRematch: boolean;
  rematching: boolean;
  onResume: () => void;
  onRematch: () => void;
  onExit: () => void;
}) {
  const effectiveVol = muted ? 0 : volume;
  const multiLocal = isLocal && playerNames.length > 1;

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-label="Menu và hướng dẫn Fart Together">
      <div className={s.main}>
        <p className={s.kicker}>
          {isLocal ? "FART TOGETHER · ĐÃ TẠM DỪNG" : "FART TOGETHER · TRẬN ONLINE VẪN CHẠY"}
        </p>
        <h2 className={s.title}>{courseName}</h2>
        {statusSummary && statusSummary.length > 0 && (
          <div className={s.summaryChips}>
            {statusSummary.map((chip) => (
              <span key={chip}>{chip}</span>
            ))}
          </div>
        )}
        <p className={s.lead}>
          Di chuyển quanh mép bè để chọn hướng, giữ phím xì để xả khí kéo dài — đẩy ngược phía bạn đứng (đứng sau để phóng thẳng, đứng trước để phanh). Xì đồng nhịp nhận +28% lực đẩy; giữ quá khi cạn gas sẽ gặp “sự cố” làm chậm bè!
        </p>

        <nav className={s.options} aria-label="Hành động">
          <button type="button" className={s.option} data-main="true" onClick={onResume}>
            Tiếp tục
          </button>
          {canRematch && (
            <button type="button" className={s.option} disabled={rematching} onClick={onRematch}>
              {rematching ? "Đang tạo ván…" : "Chơi lại"}
            </button>
          )}
          <button type="button" className={s.option} onClick={onExit}>
            Về sảnh
          </button>
        </nav>
      </div>

      <aside className={s.side}>
        <div className={s.group}>
          <div className={s.groupHead}>
            <p className={s.label}>Âm thanh</p>
            <button type="button" className={s.mutePill} onClick={onToggleMute}>
              {muted || volume === 0 ? <SpeakerSlash size={15} weight="bold" /> : <SpeakerHigh size={15} weight="bold" />}
              {muted || volume === 0 ? "Đã tắt" : "Đang bật"}
            </button>
          </div>
          <label className={s.sliderRow}>
            <span>Hiệu ứng</span>
            <input
              type="range"
              min={0}
              max={100}
              value={effectiveVol}
              aria-label="Âm lượng hiệu ứng"
              onChange={(e) => onVolumeChange(e.target.valueAsNumber)}
            />
            <output>{effectiveVol}%</output>
          </label>
        </div>

        <div className={s.group}>
          <p className={s.label}>Góc nhìn &amp; Màn hình</p>
          <div className={s.pillRow}>
            <div className={s.pills} role="group" aria-label="Góc nhìn camera">
              <button
                type="button"
                aria-pressed={cameraPreset === "chase"}
                onClick={() => onCameraPresetChange("chase")}
              >
                Góc nhìn thứ 3
              </button>
              <button
                type="button"
                aria-pressed={cameraPreset === "high"}
                onClick={() => onCameraPresetChange("high")}
              >
                Nhìn rộng trên cao
              </button>
            </div>
            <button type="button" className={s.ghostBtn} onClick={onToggleFullscreen}>
              {fullscreen ? <ArrowsIn size={15} weight="bold" /> : <ArrowsOut size={15} weight="bold" />}
              {fullscreen ? "Thu nhỏ" : "Toàn màn hình"}
            </button>
          </div>
        </div>

        <div className={s.group}>
          <p className={s.label}>Điều khiển</p>
          {multiLocal ? (
            <div className={s.localKeys}>
              {playerNames.map((name, idx) => {
                const def = CONTROL_SCHEMES[schemes[idx] ?? "wasd"];
                return (
                  <div key={`${name}-${idx}`} className={s.localKeyRow}>
                    <strong>{name}</strong>
                    <span>
                      <kbd>{def.moveKeys}</kbd> xoay · <kbd>{def.fartKey}</kbd> xì
                      {slapEnabled && (
                        <>
                          {" · "}
                          <kbd>{def.slapKey}</kbd> tát
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <dl className={s.keys}>
              <div>
                <dt>
                  <kbd>A</kbd>
                  <kbd>D</kbd>
                  <kbd>←</kbd>
                  <kbd>→</kbd>
                </dt>
                <dd>Đi quanh mép bè</dd>
              </div>
              <div>
                <dt>
                  <kbd>Space</kbd>
                  <kbd>W</kbd>
                  <kbd>↑</kbd>
                </dt>
                <dd>Giữ để xì hơi kéo dài</dd>
              </div>
              {slapEnabled && (
                <div>
                  <dt>
                    <kbd>F</kbd>
                    <kbd>/</kbd>
                  </dt>
                  <dd>Tát đồng đội phá nhịp</dd>
                </div>
              )}
              <div>
                <dt>
                  <kbd>C</kbd>
                </dt>
                <dd>Đổi góc nhìn camera</dd>
              </div>
              <div>
                <dt>
                  <kbd>M</kbd>
                </dt>
                <dd>Tắt / bật âm thanh</dd>
              </div>
              <div>
                <dt>
                  <kbd>Esc</kbd>
                </dt>
                <dd>Mở / đóng menu &amp; hướng dẫn</dd>
              </div>
            </dl>
          )}
        </div>
      </aside>
    </div>
  );
}
