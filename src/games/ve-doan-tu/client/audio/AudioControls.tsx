import { useRef, useState } from "react";
import { SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";
import { changeLevels, cue, readLevels } from "./game-audio";
import theme from "../theme/theme.module.css";
import styles from "./audio.module.css";

export function AudioControls() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [levels, setLevels] = useState(readLevels);
  const Icon = levels.music || levels.effects ? SpeakerHigh : SpeakerSlash;
  return <>
    <button type="button" className={theme.onMat} title="Âm thanh" aria-label="Âm thanh"
      onClick={() => { setLevels(readLevels()); dialog.current?.showModal(); }}>
      <Icon size={20} weight="bold" />
    </button>
    <dialog ref={dialog} className={styles.panel} aria-label="Âm thanh"
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div>
        <header><h2>Âm thanh</h2>
          <button type="button" aria-label="Đóng" onClick={() => dialog.current?.close()}><X size={20} weight="bold" /></button>
        </header>
        {(["music", "effects"] as const).map(channel => (
          <label key={channel}>
            {channel === "music" ? "Nhạc nền" : "Hiệu ứng"}
            <output>{levels[channel]}%</output>
            <input type="range" min={0} max={100} value={levels[channel]}
              aria-label={channel === "music" ? "Nhạc nền" : "Hiệu ứng"}
              onChange={e => {
                const next = { ...levels, [channel]: e.target.valueAsNumber };
                changeLevels(next);
                setLevels(next);
              }} onPointerUp={() => { if (channel === "effects") cue("correct"); }} />
          </label>
        ))}
      </div>
    </dialog>
  </>;
}
