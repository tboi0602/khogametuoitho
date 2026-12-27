"use client";
import { useEffect, useRef, useState } from "react";
import { FilmSlate, Plus, Shuffle, UploadSimple, X } from "@phosphor-icons/react";
import { normalizePack, packProblems, roleName } from "../../logic/pack";
import { MAX_ROLES, type DubAction, type DubLine, type DubPack, type DubView } from "../../logic/types";
import { fileUrl } from "../api/dub-api";
import { lineAt, Subtitle } from "../components/Subtitle";
import { useClipTime } from "../components/use-clip-time";
import { LineRow } from "./LineRow";
import { prepareClip, type PrepareStep } from "./prepare-clip";
import game from "../game.module.css";
import styles from "./pack.module.css";

const packOf = (view: DubView): DubPack => ({ video: view.video, language: view.language, roles: view.roles, lines: view.lines });
let nextId = 0;
const freshId = (prefix: string, taken: readonly { id: string }[]) => {
  let id = "";
  do id = prefix + Date.now().toString(36).slice(-5) + (nextId++).toString(36); while (taken.some(x => x.id === id));
  return id;
};

/** The host's "pack" step: upload the clip, then fix lines, times, subtitles and roles. */
export function PackEditor({ view, dispatch }: { view: DubView; dispatch: (action: DubAction) => void }) {
  const [pack, setPack] = useState<DubPack>(() => packOf(view));
  const [step, setStep] = useState<PrepareStep | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const [time, clipRef] = useClipTime(video);
  const abort = useRef<AbortController | null>(null);
  const lastStatus = useRef(0);
  const round = useRef(view.round);
  useEffect(() => {
    if (round.current === view.round) return;
    round.current = view.round;
    setPack(packOf(view));
  }, [view]);
  // Guests follow the script as the host edits it.
  useEffect(() => {
    const timer = setTimeout(() => { const clean = normalizePack(pack); if (clean) dispatch({ type: "pack", pack: clean }); }, 400);
    return () => clearTimeout(timer);
  }, [pack, dispatch]);
  useEffect(() => () => abort.current?.abort(), []);

  const report = (next: PrepareStep) => {
    setStep(next);
    const now = performance.now();
    if (now - lastStatus.current > 900) {
      lastStatus.current = now;
      dispatch({ type: "status", text: next.part === undefined ? next.text : `${next.text} ${Math.round(next.part * 100)}%` });
    }
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setNote("");
    abort.current = new AbortController();
    try {
      const made = await prepareClip(file, report, abort.current.signal);
      setPack(made.pack);
      setNote(made.note);
      dispatch({ type: "status", text: "" });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không chuẩn bị được clip.");
      dispatch({ type: "status", text: "" });
    } finally { setStep(null); abort.current = null; }
  };

  const update = (change: (p: DubPack) => DubPack) => setPack(p => change(p));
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

  if (!pack.video) return <div className={styles.upload}>
    <FilmSlate size={56} weight="duotone" />
    <h2>Chọn một đoạn video để cả nhóm lồng tiếng</h2>
    <p>Clip dưới 2 phút. Video lớn hơn 720p được thu nhỏ ngay trên máy bạn trước khi tải lên. File tự xoá sau 24 giờ.</p>
    {step ? <div className={styles.progress} role="status">
      <span>{step.text}{step.part !== undefined && ` ${Math.round(step.part * 100)}%`}</span>
      <i style={{ width: `${Math.round((step.part ?? 0.5) * 100)}%` }} data-indeterminate={step.part === undefined || undefined} />
      <button className={game.ghost} onClick={() => abort.current?.abort()}>Huỷ</button>
    </div> : <label className={game.primary}>
      <UploadSimple size={20} weight="bold" /> Chọn video
      <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" hidden onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
    </label>}
    {error && <p className={game.error} role="alert">{error}</p>}
  </div>;

  const cleaned = normalizePack(pack);
  const problems = cleaned ? packProblems(cleaned, view.players.length) : ["Có câu chưa hợp lệ, bạn xem lại giờ của từng câu."];
  const current = lineAt(pack.lines, time);
  const roleOf = (id: string) => pack.roles.find(r => r.id === id)?.name;
  return <div className={styles.editor}>
    <div className={styles.preview}>
      <div className={game.stage}>
        <video ref={clipRef} src={fileUrl(pack.video.key)} controls playsInline preload="auto" />
        <Subtitle line={current} speaker={current && roleOf(current.role)} />
      </div>
      <div className={styles.roles}>
        <h3>Vai trong clip</h3>
        <p>Máy chưa tự biết ai nói câu nào. Bạn đặt vai cho từng câu, máy sẽ chia vai ngẫu nhiên cho mọi người.</p>
        <ul>
          {pack.roles.map(role => <li key={role.id}>
            <input aria-label="Tên vai" value={role.name} maxLength={32} onChange={e => update(p => ({ ...p, roles: p.roles.map(r => r.id === role.id ? { ...r, name: e.target.value } : r) }))} />
            <small>{pack.lines.filter(l => l.role === role.id).length} câu</small>
            {pack.roles.length > 1 && <button className={game.icon} aria-label={"Xoá " + role.name} onClick={() => removeRole(role.id)}><X size={14} weight="bold" /></button>}
          </li>)}
        </ul>
        {pack.roles.length < MAX_ROLES && <button className={game.ghost} onClick={addRole}><Plus size={16} weight="bold" /> Thêm vai</button>}
      </div>
    </div>
    <div className={styles.script}>
      <header>
        <h3>Lời thoại <small>{pack.lines.length} câu{pack.language && pack.language !== "vi" && ` · tiếng gốc: ${pack.language}`}</small></h3>
        <button className={game.ghost} onClick={addLine}><Plus size={16} weight="bold" /> Thêm câu tại {time.toFixed(1)}s</button>
      </header>
      {note && <p className={game.note}>{note}</p>}
      <ol>
        {pack.lines.map((line, index) => <LineRow key={line.id} line={line} index={index} roles={pack.roles} duration={pack.video!.duration} active={current?.id === line.id}
          video={video} time={time} onChange={patch => setLine(line.id, patch)} onRemove={() => update(p => ({ ...p, lines: p.lines.filter(l => l.id !== line.id) }))} />)}
      </ol>
    </div>
    <footer className={styles.footer}>
      <button className={game.ghost} onClick={() => { setPack(p => ({ ...p, video: null, lines: [], language: null })); setNote(""); }}>Đổi video khác</button>
      <div>
        {problems.map(problem => <p key={problem} className={game.error}>{problem}</p>)}
        <button className={game.primary} disabled={problems.length > 0} onClick={() => {
          const clean = normalizePack(pack);
          if (!clean) return;
          dispatch({ type: "pack", pack: clean });
          dispatch({ type: "start" });
        }}><Shuffle size={20} weight="bold" /> Chia vai ngẫu nhiên và bắt đầu</button>
      </div>
    </footer>
  </div>;
}
