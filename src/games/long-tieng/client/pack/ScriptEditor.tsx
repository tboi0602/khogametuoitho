"use client";
import { useRef, type ReactNode } from "react";
import { Plus, X } from "@phosphor-icons/react";
import { roleName } from "../../logic/pack";
import { MAX_ROLES, type DubLine, type DubPack } from "../../logic/types";
import { linesAt, Subtitle } from "../components/Subtitle";
import { useClipTime } from "../components/use-clip-time";
import { LineRow } from "./LineRow";
import game from "../game.module.css";
import styles from "./pack.module.css";

let nextId = 0;
const freshId = (prefix: string, taken: readonly { id: string }[]) => {
  let id = "";
  do id = prefix + Date.now().toString(36).slice(-5) + (nextId++).toString(36); while (taken.some(x => x.id === id));
  return id;
};

type Props = {
  pack: DubPack & { video: NonNullable<DubPack["video"]> };
  videoSrc: string;
  onChange: (change: (pack: DubPack) => DubPack) => void;
  note?: string;
  /** Shown above the roles, e.g. the clip's title field. */
  header?: ReactNode;
  /** The background music box, under the video. */
  music?: ReactNode;
  footer: ReactNode;
  /** Replaces the hint under "Vai trong clip". */
  rolesNote?: ReactNode;
  /** Shown after each role, e.g. who plays it. */
  roleAside?: (roleId: string) => ReactNode;
  /** Under the roles, e.g. a button that clears every choice. */
  rolesFooter?: ReactNode;
};

/** The script of a clip: lines, times, subtitles and roles. Used in a room and on the clip page. */
export function ScriptEditor({ pack, videoSrc, onChange: update, note, header, music, footer, rolesNote, roleAside, rolesFooter }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, clipRef] = useClipTime(video);
  const setLine = (id: string, patch: Partial<DubLine>) => update(p => ({ ...p, lines: p.lines.map(l => l.id === id ? { ...l, ...patch } : l) }));
  const addLine = () => update(p => {
    const duration = p.video?.duration ?? 0;
    const start = Math.min(Math.max(0, duration - 1), Math.round(time * 10) / 10);
    const line: DubLine = { id: freshId("n", p.lines), start, end: Math.min(duration, start + 2), text: "", vi: "", role: p.roles[0].id };
    return { ...p, lines: [...p.lines, line].sort((a, b) => a.start - b.start) };
  });
  const addRole = () => update(p => p.roles.length >= MAX_ROLES ? p : { ...p, roles: [...p.roles, { id: freshId("r", p.roles), name: roleName(p.roles.length) }] });
  const removeRole = (id: string) => update(p => {
    const roles = p.roles.filter(r => r.id !== id);
    return { ...p, roles, lines: p.lines.map(l => l.role === id ? { ...l, role: roles[0].id } : l) };
  });
  const current = linesAt(pack.lines, time);
  const roleOf = (id: string) => pack.roles.find(r => r.id === id)?.name;
  return <div className={styles.editor}>
    <div className={styles.preview}>
      <div className={game.stage}>
        <video ref={clipRef} src={videoSrc} controls playsInline preload="auto" />
        <Subtitle items={current.map(line => ({ line, speaker: roleOf(line.role) }))} />
      </div>
      {header}
      {music}
      <div className={styles.roles}>
        <h3>Vai trong clip</h3>
        <p>{rolesNote ?? "Máy chưa tự biết ai nói câu nào. Bạn đặt vai cho từng câu, máy sẽ chia vai ngẫu nhiên cho mọi người."}</p>
        <ul>
          {pack.roles.map(role => <li key={role.id}>
            <input aria-label="Tên vai" value={role.name} maxLength={32} onChange={e => update(p => ({ ...p, roles: p.roles.map(r => r.id === role.id ? { ...r, name: e.target.value } : r) }))} />
            <small>{pack.lines.filter(l => l.role === role.id).length} câu</small>
            {roleAside?.(role.id)}
            {pack.roles.length > 1 && <button className={game.icon} aria-label={"Xoá " + role.name} onClick={() => removeRole(role.id)}><X size={14} weight="bold" /></button>}
          </li>)}
        </ul>
        <div className={styles.rolesFoot}>
          {pack.roles.length < MAX_ROLES && <button className={game.ghost} onClick={addRole}><Plus size={16} weight="bold" /> Thêm vai</button>}
          {rolesFooter}
        </div>
      </div>
    </div>
    <div className={styles.script}>
      <header>
        <h3>Lời thoại <small>{pack.lines.length} câu{pack.language && pack.language !== "vi" && ` · tiếng gốc: ${pack.language}`}</small></h3>
        <button className={game.ghost} onClick={addLine}><Plus size={16} weight="bold" /> Thêm câu tại {time.toFixed(1)}s</button>
      </header>
      {note && <p className={game.note}>{note}</p>}
      <ol>
        {pack.lines.map((line, index) => <LineRow key={line.id} line={line} index={index} roles={pack.roles} duration={pack.video.duration} active={current.includes(line)}
          video={video} time={time} onChange={patch => setLine(line.id, patch)} onRemove={() => update(p => ({ ...p, lines: p.lines.filter(l => l.id !== line.id) }))} />)}
      </ol>
    </div>
    <footer className={styles.footer}>{footer}</footer>
  </div>;
}
