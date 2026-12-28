"use client";
import { useEffect, useState } from "react";
import { FilmStrip } from "@phosphor-icons/react";
import { useProfile } from "@/components/account/useProfile";
import type { DubPack } from "../../logic/types";
import { copyClipToRoom, listClips, type ClipSummary } from "../api/clips-api";
import { clock } from "../components/use-clip-time";
import { STUDIO_PATH } from "../../paths";
import game from "../game.module.css";
import styles from "./pack.module.css";

/** In a room: start from a clip the host prepared earlier on the clip page. */
export function SavedClipPicker({ onPick }: { onPick: (pack: DubPack) => void }) {
  const profile = useProfile();
  const [clips, setClips] = useState<ClipSummary[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!profile) return;
    let live = true;
    void listClips().then(answer => { if (live) setClips(answer.ok ? answer.data.clips : []); });
    return () => { live = false; };
  }, [profile]);
  const pick = async (id: string) => {
    setBusy(id); setError("");
    const answer = await copyClipToRoom(id);
    setBusy("");
    if (answer.ok) onPick(answer.data.pack); else setError(answer.message);
  };
  if (!profile) return <p className={styles.or}>Muốn chuẩn bị clip trước? <a href={STUDIO_PATH}>Đăng nhập và tạo video</a> rồi chọn lại ở đây.</p>;
  if (!clips?.length) return <p className={styles.or}>Chưa có clip chuẩn bị sẵn. <a href={STUDIO_PATH}>Tạo video trước</a></p>;
  return <div className={styles.saved}>
    <h3>Hoặc dùng clip đã chuẩn bị</h3>
    <ul>
      {clips.map(clip => <li key={clip.id}>
        <FilmStrip size={22} weight="duotone" />
        <span><b>{clip.title}</b><small>{clock(clip.duration)} · {clip.lines} câu · {clip.roles} vai</small></span>
        <button className={game.ghost} disabled={!!busy} onClick={() => void pick(clip.id)}>{busy === clip.id ? "Đang lấy…" : "Dùng clip này"}</button>
      </li>)}
    </ul>
    {error && <p className={game.error} role="alert">{error}</p>}
  </div>;
}
