"use client";
import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ArrowsOut, FilmSlate, UploadSimple } from "@phosphor-icons/react";
import type { DubPack } from "../../logic/types";
import { isClipFile } from "./clip-file";
import { importClipFile, prepareClip, type PrepareStep } from "./prepare-clip";
import game from "../game.module.css";
import styles from "./pack.module.css";

type Props = {
  title: string;
  /** Says what happens to the uploaded file. */
  note: string;
  /** `title` comes with a clip opened from a saved file. */
  onReady: (pack: DubPack, note: string, title?: string) => void;
  onStep?: (step: PrepareStep | null) => void;
  children?: ReactNode;
};

/** Pick a file, then shrink, upload, recognise and translate it (see `prepare-clip.ts`). */
export function ClipUpload({ title, note, onReady, onStep, children }: Props) {
  const [step, setStep] = useState<PrepareStep | null>(null);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const [dragging, setDragging] = useState(false);
  const [lostFullscreen, setLostFullscreen] = useState(false);
  /** Set when the page was fullscreen as the file dialog opened. */
  const wasFullscreen = useRef(false);
  const report = (next: PrepareStep | null) => { setStep(next); onStep?.(next); };
  // Some browsers leave fullscreen to show their file dialog. Ask to go back as soon as the dialog
  // closes; when the browser wants a fresh tap for that, a button offers it.
  const restoreFullscreen = useCallback(() => {
    if (!wasFullscreen.current) return;
    wasFullscreen.current = false;
    if (document.fullscreenElement) return;
    void document.documentElement.requestFullscreen().then(() => setLostFullscreen(false), () => setLostFullscreen(true));
  }, []);
  useEffect(() => {
    const back = () => setTimeout(restoreFullscreen, 0);
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [restoreFullscreen]);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    abort.current = new AbortController();
    try {
      if (isClipFile(file)) {
        const opened = await importClipFile(file, report);
        onReady(opened.pack, opened.note, opened.title);
      } else {
        const made = await prepareClip(file, report, abort.current.signal);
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
  return <div className={styles.upload} data-dragging={dragging || undefined}
    onDragOver={event => { if (!step) { event.preventDefault(); setDragging(true); } }}
    onDragLeave={() => setDragging(false)} onDrop={drop}>
    <FilmSlate size={56} weight="duotone" />
    <h2>{title}</h2>
    <p>{note}</p>
    {step ? <div className={styles.progress} role="status">
      <span>{step.text}{step.part !== undefined && ` ${Math.round(step.part * 100)}%`}</span>
      <i style={{ width: `${Math.round((step.part ?? 0.5) * 100)}%` }} data-indeterminate={step.part === undefined || undefined} />
      <button className={game.ghost} onClick={() => abort.current?.abort()}>Huỷ</button>
    </div> : <>
      <label className={game.primary} onPointerDown={() => { wasFullscreen.current = !!document.fullscreenElement; }}>
        <UploadSimple size={20} weight="bold" /> Chọn video hoặc gói
        <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*,.zip,application/zip" hidden
          ref={input => {
            if (!input) return;
            // React has no prop for the file dialog's "cancel" event yet.
            input.addEventListener("cancel", restoreFullscreen);
            return () => input.removeEventListener("cancel", restoreFullscreen);
          }}
          onChange={event => { restoreFullscreen(); void pick(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      <small className={styles.dropHint}>Chọn hoặc kéo thả file video, hay file gói .longtieng.zip đã lưu trước đó.</small>
    </>}
    {lostFullscreen && !document.fullscreenElement && <button className={game.ghost} onClick={() => void document.documentElement.requestFullscreen().then(() => setLostFullscreen(false), () => {})}>
      <ArrowsOut size={16} weight="bold" /> Về lại toàn màn hình
    </button>}
    {error && <p className={game.error} role="alert">{error}</p>}
    {!step && children}
  </div>;
}
