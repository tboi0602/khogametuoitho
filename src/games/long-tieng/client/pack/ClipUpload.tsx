"use client";
import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ArrowsOut, UploadSimple } from "@phosphor-icons/react";
import { enterRoomFullscreen } from "@/core/room/use-room-browser";
import type { DubPack } from "../../logic/types";
import { isClipFile } from "./clip-file";
import { importClipFile, prepareClip, type PrepareStep } from "./prepare-clip";
import { TrimCrop } from "./TrimCrop";
import type { ClipEdit } from "../media/clip-edit";
import game from "../game.module.css";
import styles from "./pack.module.css";

type Props = {
  title: string;
  /** Says what happens to the uploaded file. */
  note: string;
  /** Next to the upload button, e.g. a link to the clip page. */
  aside?: ReactNode;
  /** Opens "Cắt và căn khung" after a video is picked, before anything is uploaded. */
  trimFirst?: boolean;
  /** `title` comes with a clip opened from a saved file. */
  onReady: (pack: DubPack, note: string, title?: string) => void;
  onStep?: (step: PrepareStep | null) => void;
  children?: ReactNode;
};

/** Pick a file, then shrink, upload, recognise and translate it (see `prepare-clip.ts`). */
export function ClipUpload({ title, note, aside, trimFirst, onReady, onStep, children }: Props) {
  const [pending, setPending] = useState<File | null>(null);
  const [step, setStep] = useState<PrepareStep | null>(null);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const [dragging, setDragging] = useState(false);
  const [lostFullscreen, setLostFullscreen] = useState(false);
  /** Set when the page was fullscreen as the file dialog opened. */
  const wasFullscreen = useRef(false);
  const report = (next: PrepareStep | null) => { setStep(next); onStep?.(next); };
  // Chrome always leaves fullscreen while its file window is open, for safety, and no page can stop
  // that. Go back the moment the window closes; when the browser wants a fresh tap first, the room
  // goes back on the next tap anywhere, and a button says so.
  const restoreFullscreen = useCallback(() => {
    if (!wasFullscreen.current) return;
    wasFullscreen.current = false;
    if (document.fullscreenElement) return;
    void enterRoomFullscreen().then(() => setLostFullscreen(false), () => setLostFullscreen(true));
  }, []);
  useEffect(() => {
    const back = () => { if (document.fullscreenElement) setLostFullscreen(false); };
    document.addEventListener("fullscreenchange", back);
    return () => document.removeEventListener("fullscreenchange", back);
  }, []);
  useEffect(() => {
    const back = () => setTimeout(restoreFullscreen, 0);
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [restoreFullscreen]);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (trimFirst && !isClipFile(file)) { setError(""); setPending(file); return; }
    await run(file);
  };
  const run = async (file: File, edit?: ClipEdit) => {
    setError("");
    abort.current = new AbortController();
    try {
      if (isClipFile(file)) {
        const opened = await importClipFile(file, report);
        onReady(opened.pack, opened.note, opened.title);
      } else {
        const made = await prepareClip(file, report, abort.current.signal, edit);
        onReady(made.pack, made.note);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không chuẩn bị được clip.");
    } finally { report(null); abort.current = null; }
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!step) void pick([...event.dataTransfer.files].find(f => f.type.startsWith("video/") || isClipFile(f)) ?? event.dataTransfer.files[0]);
  };
  if (pending) return <TrimCrop file={pending} onCancel={() => setPending(null)} onDone={edit => { const file = pending; setPending(null); void run(file, edit); }} />;
  const button = <label className={game.ghost} data-busy={step ? true : undefined} onPointerDown={() => { wasFullscreen.current = !!document.fullscreenElement; }}>
    <UploadSimple size={17} weight="bold" /> Tải video hoặc gói
    <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*,.zip,application/zip" hidden disabled={!!step}
      ref={input => {
        if (!input) return;
        // React has no prop for the file dialog's "cancel" event yet.
        input.addEventListener("cancel", restoreFullscreen);
        return () => input.removeEventListener("cancel", restoreFullscreen);
      }}
      onChange={event => { restoreFullscreen(); void pick(event.target.files?.[0]); event.target.value = ""; }} />
  </label>;
  return <div className={styles.upload} data-dragging={dragging || undefined}
    onDragOver={event => { if (!step) { event.preventDefault(); setDragging(true); } }}
    onDragLeave={() => setDragging(false)} onDrop={drop}>
    <header className={styles.uploadHead}>
      <div>
        <h2>{title}</h2>
        <p>{note}</p>
      </div>
      <div className={styles.uploadActions}>{aside}{!step && button}</div>
    </header>
    {step && <div className={styles.progress} role="status">
      <span>{step.text}{step.part !== undefined && ` ${Math.round(step.part * 100)}%`}</span>
      <i style={{ width: `${Math.round((step.part ?? 0.5) * 100)}%` }} data-indeterminate={step.part === undefined || undefined} />
      <button className={game.ghost} onClick={() => abort.current?.abort()}>Huỷ</button>
    </div>}
    {lostFullscreen && !document.fullscreenElement && <button className={game.ghost} onClick={() => void enterRoomFullscreen().then(() => setLostFullscreen(false), () => {})}>
      <ArrowsOut size={16} weight="bold" /> Về lại toàn màn hình
    </button>}
    {error && <p className={game.error} role="alert">{error}</p>}
    {!step && children}
    {!step && <small className={styles.dropHint}>Có thể kéo thả file video, hay file gói .longtieng.zip đã lưu, vào khung này.</small>}
  </div>;
}
