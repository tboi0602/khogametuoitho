"use client";
import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ArrowsOut, FilmSlate, UploadSimple } from "@phosphor-icons/react";
import type { DubPack } from "../../logic/types";
import { separatorReady } from "../media/demucs";
import { prepareClip, type PrepareStep } from "./prepare-clip";
import game from "../game.module.css";
import styles from "./pack.module.css";

type Props = {
  title: string;
  /** Says what happens to the uploaded file. */
  note: string;
  onReady: (pack: DubPack, note: string) => void;
  onStep?: (step: PrepareStep | null) => void;
  children?: ReactNode;
};

/** Pick a file, then shrink, upload, recognise and translate it (see `prepare-clip.ts`). */
export function ClipUpload({ title, note, onReady, onStep, children }: Props) {
  const [step, setStep] = useState<PrepareStep | null>(null);
  const [error, setError] = useState("");
  const [separate, setSeparate] = useState(separatorReady);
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
      const made = await prepareClip(file, report, abort.current.signal, { separateMusic: separatorReady && separate });
      onReady(made.pack, made.note);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không chuẩn bị được clip.");
    } finally { report(null); abort.current = null; }
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!step) void pick([...event.dataTransfer.files].find(f => f.type.startsWith("video/")) ?? event.dataTransfer.files[0]);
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
        <UploadSimple size={20} weight="bold" /> Chọn video
        <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" hidden
          ref={input => {
            if (!input) return;
            // React has no prop for the file dialog's "cancel" event yet.
            input.addEventListener("cancel", restoreFullscreen);
            return () => input.removeEventListener("cancel", restoreFullscreen);
          }}
          onChange={event => { restoreFullscreen(); void pick(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      <small className={styles.dropHint}>hoặc kéo thả file video vào khung này</small>
    </>}
    {lostFullscreen && !document.fullscreenElement && <button className={game.ghost} onClick={() => void document.documentElement.requestFullscreen().then(() => setLostFullscreen(false), () => {})}>
      <ArrowsOut size={16} weight="bold" /> Về lại toàn màn hình
    </button>}
    {!step && separatorReady && <label className={styles.option}>
      <input type="checkbox" checked={separate} onChange={event => setSeparate(event.target.checked)} />
      <span><b>Tách giọng gốc khỏi nhạc nền</b> Chạy trên máy bạn, lần đầu tải mô hình khoảng 170 MB. Khi xem lại chỉ còn nhạc nền và giọng cả nhóm.</span>
    </label>}
    {error && <p className={game.error} role="alert">{error}</p>}
    {!step && children}
  </div>;
}
