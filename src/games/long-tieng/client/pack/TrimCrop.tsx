"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Crop as CropIcon, Play, Scissors } from "@phosphor-icons/react";
import { MAX_CLIP_SECONDS } from "../../logic/types";
import { parseClock } from "../components/parse-clock";
import { clock } from "../components/use-clip-time";
import { ASPECTS, bitrateFor, clockText, cropFor, editLength, editProblems, type Aspect, type ClipEdit } from "../media/clip-edit";
import { fit720 } from "../media/probe";
import { size as fileSize } from "./file-size";
import game from "../game.module.css";
import styles from "./pack.module.css";

const UPLOAD_LIMIT = 95 * 1024 * 1024;

type Props = { file: File; onDone: (edit: ClipEdit) => void; onCancel: () => void };

/**
 * "Cắt và căn khung": pick the stretch to keep (at most 5 minutes) and the frame, before anything is
 * uploaded. Only that part is recorded and saved, so the store keeps just what was chosen.
 */
export function TrimCrop({ file, onDone, onCancel }: Props) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [info, setInfo] = useState<{ duration: number; width: number; height: number } | null>(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [aspect, setAspect] = useState<Aspect>(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 });
  const [time, setTime] = useState(0);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const previewEnd = useRef<number | null>(null);

  const loaded = () => {
    const v = video.current;
    if (!v || !Number.isFinite(v.duration)) return;
    setInfo({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
    setEnd(Math.min(v.duration, MAX_CLIP_SECONDS));
  };
  const crop = info ? cropFor(info.width, info.height, aspect, zoom, center.x, center.y) : null;
  const edit: ClipEdit | null = info && crop ? { start, end, crop } : null;
  const problems = edit && info ? editProblems(edit, info.duration) : [];
  const length = editLength({ start, end });
  const out = crop ? fit720(crop.width, crop.height) : null;
  const bytes = (bitrateFor(length, UPLOAD_LIMIT) + 128_000) * length / 8;

  const seek = (t: number) => { const v = video.current; if (v) { v.currentTime = t; setTime(t); } };
  const preview = () => {
    const v = video.current;
    if (!v) return;
    previewEnd.current = end;
    v.currentTime = start;
    void v.play();
  };
  const onTime = () => {
    const v = video.current;
    if (!v) return;
    setTime(v.currentTime);
    if (previewEnd.current !== null && v.currentTime >= previewEnd.current) { v.pause(); previewEnd.current = null; }
  };
  // Drag the frame to move it; the rest of the picture is dimmed.
  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, cx: center.x, cy: center.y };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current, box = stage.current?.getBoundingClientRect();
    if (!from || !box) return;
    setCenter({ x: Math.min(1, Math.max(0, from.cx + (event.clientX - from.x) / box.width)), y: Math.min(1, Math.max(0, from.cy + (event.clientY - from.y) / box.height)) });
  };
  const up = () => { drag.current = null; };

  return <div className={styles.trim}>
    <header className={styles.uploadHead}>
      <div>
        <h2><Scissors size={24} weight="duotone" /> Cắt và căn khung</h2>
        <p>Chọn đoạn muốn giữ (dưới {MAX_CLIP_SECONDS / 60} phút) và khung hình. Chỉ phần này được lưu, nên kho chỉ tốn đúng dung lượng của nó.</p>
      </div>
    </header>
    <div className={styles.trimBody}>
      <div className={styles.trimStage} ref={stage} style={info ? { aspectRatio: `${info.width} / ${info.height}` } : undefined}>
        <video ref={video} src={url} playsInline muted={false} preload="auto" onLoadedMetadata={loaded} onDurationChange={loaded} onTimeUpdate={onTime} onClick={e => { const v = e.currentTarget; if (v.paused) void v.play(); else v.pause(); }} />
        {info && crop && <div className={styles.cropBox} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          style={{ left: `${crop.x / info.width * 100}%`, top: `${crop.y / info.height * 100}%`, width: `${crop.width / info.width * 100}%`, height: `${crop.height / info.height * 100}%` }}
          aria-label="Khung hình, kéo để di chuyển" role="group" />}
      </div>
      <div className={styles.trimSide}>
        <section>
          <h3><CropIcon size={18} weight="bold" /> Khung hình</h3>
          <div className={styles.aspects} role="radiogroup" aria-label="Tỉ lệ khung">
            {ASPECTS.map(a => <button key={a.label} type="button" role="radio" aria-checked={aspect === a.value} onClick={() => setAspect(a.value)}>{a.label}</button>)}
          </div>
          <label className={styles.zoom}>Phóng to
            <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={e => setZoom(Number(e.target.value))} />
            <span>{Math.round(zoom * 100)}%</span>
          </label>
          <p className={styles.trimHint}>Kéo khung trên video để chọn phần muốn giữ.</p>
        </section>
        <section>
          <h3><Scissors size={18} weight="bold" /> Đoạn giữ lại</h3>
          {info && <div className={styles.timeline} style={{ ["--from" as string]: `${start / info.duration * 100}%`, ["--to" as string]: `${end / info.duration * 100}%`, ["--at" as string]: `${time / info.duration * 100}%` }}>
            <i />
            <input type="range" aria-label="Điểm đầu" min={0} max={info.duration} step={0.1} value={start} onChange={e => { const t = Math.min(Number(e.target.value), end - 1); setStart(t); seek(t); }} />
            <input type="range" aria-label="Điểm cuối" min={0} max={info.duration} step={0.1} value={end} onChange={e => { const t = Math.max(Number(e.target.value), start + 1); setEnd(t); seek(t); }} />
          </div>}
          <div className={styles.trimTimes}>
            <TimeBox label="Từ" value={start} onSet={t => setStart(Math.max(0, Math.min(t, end - 1)))} onHere={() => setStart(Math.min(time, end - 1))} />
            <TimeBox label="Đến" value={end} onSet={t => setEnd(Math.min(info?.duration ?? t, Math.max(t, start + 1)))} onHere={() => setEnd(Math.max(time, start + 1))} />
          </div>
          <p className={styles.trimHint}>Dài <b>{clockText(length)}</b> trên {clockText(info?.duration ?? 0)} của video · tối đa {clockText(MAX_CLIP_SECONDS)}</p>
          <button type="button" className={game.ghost} disabled={!info} onClick={preview}><Play size={16} weight="fill" /> Xem đoạn đã chọn</button>
        </section>
        {out && <p className={styles.trimSummary}>Sẽ lưu {clockText(length)}, khung {out.width}×{out.height}, khoảng {fileSize(bytes)}.</p>}
        {problems.map(p => <p key={p} className={game.error}>{p}</p>)}
        <div className={styles.trimActions}>
          <button type="button" className={game.ghost} onClick={onCancel}>Chọn video khác</button>
          <button type="button" className={game.primary} disabled={!edit || problems.length > 0} onClick={() => edit && onDone(edit)}><Scissors size={18} weight="bold" /> Cắt và tiếp tục</button>
        </div>
      </div>
    </div>
  </div>;
}

/** A time the host can type ("1:05.5"), with a button to take the video's current position. */
function TimeBox({ label, value, onSet, onHere }: { label: string; value: number; onSet: (t: number) => void; onHere: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { if (draft !== null) { const t = parseClock(draft); if (t !== null) onSet(t); setDraft(null); } };
  return <label className={styles.trimTime}>
    <span>{label}</span>
    <input value={draft ?? clock(value)} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") setDraft(null); }} />
    <button type="button" onClick={onHere}>Tại đây</button>
  </label>;
}
