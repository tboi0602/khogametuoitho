"use client";
import { useEffect, useState } from "react";
import { useProfile } from "@/components/account/useProfile";
import type { DubPack, DubShelf, ShelfClip } from "../../logic/types";
import { copyClipToRoom, deleteClip, listClips, type ClipSummary } from "../api/clips-api";
import { STUDIO_PATH } from "../../paths";
import { ClipCards } from "./ClipCards";
import { useClipThumbs } from "./use-clip-thumbs";
import game from "../game.module.css";
import styles from "./pack.module.css";

const shelfOf = (clips: readonly ClipSummary[]): ShelfClip[] =>
  clips.map(c => ({ id: c.id, title: c.title, duration: c.duration, lines: c.lines, roles: c.roleNames ?? [], thumb: c.thumb ?? null }));

type Props = {
  onPick: (pack: DubPack) => void;
  /** Shares the cards with the room, so guests see what the host sees. */
  onShelf: (shelf: DubShelf) => void;
};

/** In a room: the host's prepared clips as cards; one press takes a copy into the room. */
export function SavedClipPicker({ onPick, onShelf }: Props) {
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
  useClipThumbs(clips, (id, thumb) => setClips(list => list?.map(c => c.id === id ? { ...c, thumb } : c) ?? null));
  useEffect(() => { if (clips) onShelf({ clips: shelfOf(clips), picking: busy }); }, [clips, busy, onShelf]);
  const pick = async (id: string) => {
    setBusy(id); setError("");
    const answer = await copyClipToRoom(id);
    setBusy("");
    if (answer.ok) onPick(answer.data.pack); else setError(answer.message);
  };
  const remove = async (id: string) => {
    setError("");
    const answer = await deleteClip(id);
    if (answer.ok) setClips(list => list?.filter(c => c.id !== id) ?? null); else setError(answer.message);
  };
  if (!profile) return <p className={styles.or}>Muốn chuẩn bị clip trước? <a href={STUDIO_PATH}>Đăng nhập và tạo video</a> rồi chọn lại ở đây.</p>;
  if (clips === null) return <p className={styles.or}>Đang tải clip đã chuẩn bị…</p>;
  if (!clips.length) return <p className={styles.or}>Chưa có clip chuẩn bị sẵn. <a href={STUDIO_PATH}>Tạo video trước</a></p>;
  return <div className={styles.saved}>
    <ClipCards clips={shelfOf(clips)} picking={busy} onPick={id => void pick(id)} onDelete={id => void remove(id)} />
    {error && <p className={game.error} role="alert">{error}</p>}
  </div>;
}
