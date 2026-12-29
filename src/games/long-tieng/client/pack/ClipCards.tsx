"use client";
import { useState } from "react";
import { CircleNotch, FilmStrip, Trash } from "@phosphor-icons/react";
import type { ShelfClip } from "../../logic/types";
import { clock } from "../components/use-clip-time";
import styles from "./pack.module.css";

type Props = {
  clips: readonly ShelfClip[];
  /** The clip being taken into the room, shown as busy. */
  picking?: string;
  /** Leave out for guests: the cards are then only shown, not pressed. */
  onPick?: (id: string) => void;
  /** Says who is choosing, on the busy card a guest sees. */
  chooser?: string;
  /** The host's own clips only: a bin on each card, pressed twice to delete. */
  onDelete?: (id: string) => void;
};

const MAX_CHIPS = 4;

/** Prepared clips as cards: a frame of the video behind the title, length, lines and roles. */
export function ClipCards({ clips, picking = "", onPick, chooser, onDelete }: Props) {
  const [confirm, setConfirm] = useState("");
  return <ul className={styles.cards}>
    {clips.map(clip => {
      const busy = picking === clip.id;
      const body = <>
        {clip.thumb ? <img src={clip.thumb} alt="" loading="lazy" /> : <span className={styles.cardBlank}><FilmStrip size={40} weight="duotone" /></span>}
        <span className={styles.cardText}>
          <b>{clip.title}</b>
          <small>{clock(clip.duration)} · {clip.lines} câu · {clip.roles.length} vai</small>
          {clip.roles.length > 0 && <span className={styles.chips}>
            {clip.roles.slice(0, MAX_CHIPS).map(role => <i key={role}>{role}</i>)}
            {clip.roles.length > MAX_CHIPS && <i>+{clip.roles.length - MAX_CHIPS}</i>}
          </span>}
        </span>
        {busy && <span className={styles.cardBusy}><CircleNotch size={22} weight="bold" /> {onPick ? "Đang lấy clip…" : `${chooser ?? "Chủ phòng"} chọn clip này`}</span>}
      </>;
      return <li key={clip.id} data-busy={busy || undefined}>
        {onPick
          ? <button className={styles.card} disabled={!!picking} onClick={() => onPick(clip.id)} aria-label={`Dùng clip ${clip.title}`}>{body}</button>
          : <div className={styles.card}>{body}</div>}
        {onDelete && !busy && <button className={styles.cardDelete} data-confirm={confirm === clip.id || undefined} disabled={!!picking}
          aria-label={confirm === clip.id ? `Bấm lần nữa để xoá ${clip.title}` : `Xoá clip ${clip.title}`}
          onClick={() => { if (confirm === clip.id) { setConfirm(""); onDelete(clip.id); } else setConfirm(clip.id); }}>
          <Trash size={15} weight="bold" />{confirm === clip.id && " Xoá?"}
        </button>}
      </li>;
    })}
  </ul>;
}
