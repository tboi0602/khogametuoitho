"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FilmSlate, UploadSimple } from "@phosphor-icons/react";
import type { DubPack } from "../../logic/types";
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
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const report = (next: PrepareStep | null) => { setStep(next); onStep?.(next); };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    abort.current = new AbortController();
    try {
      const made = await prepareClip(file, report, abort.current.signal);
      onReady(made.pack, made.note);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không chuẩn bị được clip.");
    } finally { report(null); abort.current = null; }
  };
  return <div className={styles.upload}>
    <FilmSlate size={56} weight="duotone" />
    <h2>{title}</h2>
    <p>{note}</p>
    {step ? <div className={styles.progress} role="status">
      <span>{step.text}{step.part !== undefined && ` ${Math.round(step.part * 100)}%`}</span>
      <i style={{ width: `${Math.round((step.part ?? 0.5) * 100)}%` }} data-indeterminate={step.part === undefined || undefined} />
      <button className={game.ghost} onClick={() => abort.current?.abort()}>Huỷ</button>
    </div> : <label className={game.primary}>
      <UploadSimple size={20} weight="bold" /> Chọn video
      <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" hidden onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
    </label>}
    {error && <p className={game.error} role="alert">{error}</p>}
    {!step && children}
  </div>;
}
