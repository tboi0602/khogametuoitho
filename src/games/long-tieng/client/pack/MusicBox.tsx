"use client";
import { useState } from "react";
import { MusicNotes, Trash, UploadSimple } from "@phosphor-icons/react";
import { checkMusic } from "../media/music-file";
import game from "../game.module.css";
import styles from "./pack.module.css";

type Props = {
  /** Where the current music plays from, or null when the clip has none. */
  src: string | null;
  onUpload: (mp3: Blob) => Promise<void>;
  onRemove: () => void | Promise<void>;
};

/** The host's MP3 background music. The finished dub plays it under the recorded lines. */
export function MusicBox({ src, onUpload, onRemove }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setBusy(true);
    try { await onUpload(await checkMusic(file)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Chưa tải được nhạc nền."); }
    finally { setBusy(false); }
  };
  return <section className={styles.music}>
    <h3><MusicNotes size={18} weight="bold" /> Nhạc nền</h3>
    {src
      ? <audio controls preload="none" src={src} />
      : <p>Chưa có nhạc nền: trong câu có giọng thu chỉ nghe giọng cả nhóm. Bạn tách nhạc khỏi giọng ở trang tách giọng rồi tải file MP3 lên đây.</p>}
    <div className={styles.musicActions}>
      <label className={game.ghost} aria-disabled={busy || undefined}>
        <UploadSimple size={16} weight="bold" /> {busy ? "Đang tải lên…" : src ? "Đổi file MP3" : "Thêm nhạc nền MP3"}
        <input type="file" accept="audio/mpeg,.mp3" hidden disabled={busy} onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      {src && !busy && <button className={game.ghost} onClick={() => void onRemove()}><Trash size={16} /> Bỏ nhạc nền</button>}
    </div>
    {error && <p className={game.error} role="alert">{error}</p>}
  </section>;
}
