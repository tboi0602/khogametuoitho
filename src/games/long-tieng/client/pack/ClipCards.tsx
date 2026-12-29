"use client";
import { CircleNotch, FilmStrip } from "@phosphor-icons/react";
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
};

const MAX_CHIPS = 4;

/** Prepared clips as cards: a frame of the video behind the title, length, lines and roles. */
export function ClipCards({ clips, picking = "", onPick, chooser }: Props) {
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
      </li>;
    })}
  </ul>;
}
