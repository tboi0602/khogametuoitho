import { memo, useState, type RefObject } from "react";
import { Play, Trash } from "@phosphor-icons/react";
import type { DubLine, DubRole } from "../../logic/types";
import { MIN_LINE_SECONDS } from "../../logic/pack";
import { playRange } from "../components/play-range";
import { parseClock } from "../components/parse-clock";
import { clock } from "../components/use-clip-time";
import game from "../game.module.css";
import styles from "./pack.module.css";

type Props = {
  line: DubLine; index: number; roles: readonly DubRole[]; duration: number; active: boolean; time: number;
  video: RefObject<HTMLVideoElement | null>; onChange: (patch: Partial<DubLine>) => void; onRemove: () => void;
};

const round = (n: number) => Math.round(n * 10) / 10;

function TimeField({ label, value, onSet, onHere }: { label: string; value: number; onSet: (value: number) => void; onHere: () => void }) {
  // What the host is typing; the time is set when they leave the box or press Enter.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const typed = parseClock(draft);
    if (typed !== null) onSet(typed);
    setDraft(null);
  };
  return <div className={styles.time}>
    <span>{label}</span>
    <button aria-label={label + " sớm hơn"} onClick={() => onSet(value - 0.1)}>−</button>
    <input aria-label={label + " (giây, hoặc phút:giây)"} inputMode="decimal" value={draft ?? clock(value)}
      onFocus={event => { setDraft(clock(value)); event.target.select(); }}
      onChange={event => setDraft(event.target.value)} onBlur={commit}
      onKeyDown={event => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") { setDraft(null); event.currentTarget.blur(); }
      }} />
    <button aria-label={label + " muộn hơn"} onClick={() => onSet(value + 0.1)}>+</button>
    <button className={styles.here} title="Lấy vị trí đang dừng của video" onClick={onHere}>Tại đây</button>
  </div>;
}

/** One editable line: when it is said, by which role, and its subtitle. */
export const LineRow = memo(function LineRow({ line, index, roles, duration, active, time, video, onChange, onRemove }: Props) {
  const setStart = (value: number) => onChange({ start: round(Math.max(0, Math.min(value, line.end - MIN_LINE_SECONDS))) });
  const setEnd = (value: number) => onChange({ end: round(Math.min(duration, Math.max(value, line.start + MIN_LINE_SECONDS))) });
  return <li className={styles.line} data-active={active || undefined}>
    <div className={styles.lineHead}>
      <b>{index + 1}</b>
      <button className={game.icon} aria-label={`Nghe câu ${index + 1}`} onClick={() => video.current && playRange(video.current, line.start, line.end)}><Play size={14} weight="fill" /></button>
      <TimeField label="Từ" value={line.start} onSet={setStart} onHere={() => setStart(time)} />
      <TimeField label="Đến" value={line.end} onSet={setEnd} onHere={() => setEnd(time)} />
    </div>
    <div className={styles.roleRow}>
      <div className={styles.rolePick} role="radiogroup" aria-label="Vai">
        {roles.map(role => <button key={role.id} role="radio" aria-checked={line.role === role.id} onClick={() => onChange({ role: role.id })}>{role.name}</button>)}
      </div>
      <button className={game.icon} aria-label={`Xoá câu ${index + 1}`} onClick={onRemove}><Trash size={15} /></button>
    </div>
    <label><span>Lời gốc</span><input value={line.text} maxLength={240} onChange={e => onChange({ text: e.target.value })} /></label>
    <label><span>Vietsub</span><input value={line.vi} maxLength={240} onChange={e => onChange({ vi: e.target.value })} /></label>
  </li>;
});
