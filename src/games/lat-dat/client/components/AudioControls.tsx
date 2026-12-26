"use client";
import { useEffect, useRef, useState } from "react";
import { MusicNotes, SpeakerHigh, SpeakerSlash, Waveform } from "@phosphor-icons/react";
import { playUi } from "../audio/engine";
import {
  readAudioLevels,
  saveAudioLevels,
  subscribeAudioLevels,
  toggleMute,
  type AudioLevels,
} from "../audio/settings";
import styles from "./audio-controls.module.css";

/** Compact speaker toggle + volume popover for Preparation / Phòng thay đồ. */
export function AudioControls() {
  const [levels, setLevels] = useState<AudioLevels>(readAudioLevels);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => subscribeAudioLevels(setLevels), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const muted = levels.music === 0 && levels.effects === 0;
  const Icon = muted ? SpeakerSlash : SpeakerHigh;

  return (
    <div ref={rootRef} className={styles.wrap}>
      <button
        type="button"
        className={styles.trigger}
        aria-label="Âm thanh"
        aria-expanded={open}
        title={muted ? "Đang tắt tiếng · Bấm chỉnh âm thanh" : "Chỉnh âm lượng nhạc nền & hiệu ứng"}
        onClick={() => {
          setOpen((v) => !v);
          playUi("click");
        }}
      >
        <Icon size={19} weight="bold" />
      </button>
      {open && (
        <div className={styles.popover} role="dialog" aria-label="Cài đặt âm thanh">
          <div className={styles.header}>
            <strong>Âm thanh</strong>
            <button
              type="button"
              className={styles.muteBtn}
              onClick={() => {
                const next = toggleMute(levels);
                setLevels(next);
                if (next.effects > 0) playUi("pop");
              }}
            >
              {muted ? "Bật tiếng" : "Tắt tiếng"}
            </button>
          </div>
          <label className={styles.row}>
            <span className={styles.rowLabel}>
              <MusicNotes size={16} weight="fill" /> Nhạc nền
            </span>
            <output className={styles.pct}>{levels.music}%</output>
            <input
              type="range"
              min={0}
              max={100}
              value={levels.music}
              aria-label="Âm lượng nhạc nền"
              onChange={(e) => setLevels(saveAudioLevels({ ...levels, music: e.target.valueAsNumber }))}
            />
          </label>
          <label className={styles.row}>
            <span className={styles.rowLabel}>
              <Waveform size={16} weight="fill" /> Hiệu ứng
            </span>
            <output className={styles.pct}>{levels.effects}%</output>
            <input
              type="range"
              min={0}
              max={100}
              value={levels.effects}
              aria-label="Âm lượng hiệu ứng"
              onChange={(e) => setLevels(saveAudioLevels({ ...levels, effects: e.target.valueAsNumber }))}
              onPointerUp={() => playUi("pop")}
            />
          </label>
        </div>
      )}
    </div>
  );
}

/** Inline translucent audio sliders designed for the dark blurred PauseMenu sidebar. */
export function PauseAudioGroup() {
  const [levels, setLevels] = useState<AudioLevels>(readAudioLevels);
  useEffect(() => subscribeAudioLevels(setLevels), []);
  const muted = levels.music === 0 && levels.effects === 0;

  return (
    <div className={styles.pauseGroup}>
      <div className={styles.pauseHead}>
        <p className={styles.pauseLabel}>Âm thanh</p>
        <button
          type="button"
          className={styles.pauseMute}
          onClick={() => {
            const next = toggleMute(levels);
            setLevels(next);
            if (next.effects > 0) playUi("pop");
          }}
        >
          {muted ? <SpeakerSlash size={15} weight="bold" /> : <SpeakerHigh size={15} weight="bold" />}
          {muted ? "Đã tắt" : "Đang bật"}
        </button>
      </div>
      <label className={styles.pauseRow}>
        <span>Nhạc nền</span>
        <input
          type="range"
          min={0}
          max={100}
          value={levels.music}
          aria-label="Âm lượng nhạc nền"
          onChange={(e) => setLevels(saveAudioLevels({ ...levels, music: e.target.valueAsNumber }))}
        />
        <output>{levels.music}%</output>
      </label>
      <label className={styles.pauseRow}>
        <span>Hiệu ứng</span>
        <input
          type="range"
          min={0}
          max={100}
          value={levels.effects}
          aria-label="Âm lượng hiệu ứng"
          onChange={(e) => setLevels(saveAudioLevels({ ...levels, effects: e.target.valueAsNumber }))}
          onPointerUp={() => playUi("pop")}
        />
        <output>{levels.effects}%</output>
      </label>
    </div>
  );
}
