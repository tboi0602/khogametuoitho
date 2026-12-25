"use client";

import { useState } from "react";
import { Copy, SignOut } from "@phosphor-icons/react";
import type { PreparationProps } from "@/core/game/client";
import { GalleryButton } from "../gallery/GalleryButton";
import { Desk } from "../theme/Desk";
import theme from "../theme/theme.module.css";
import { PlayerCard } from "./PlayerCard";
import styles from "./lobby.module.css";

/** The room, from the first person in until the match starts. Replaces the site's lobby. */
export default function LobbyScreen({ rules, room, playerId, inviteUrl, canStart, onStart, onExit }: PreparationProps) {
  const [copied, setCopied] = useState("");
  if (!room) return null;
  const waiting = room.phase === "waiting";
  const host = room.members.find((m) => m.id === playerId)?.host ?? false;
  const missing = room.minPlayers - room.members.length;

  const invite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied("Đã chép link");
    } catch {
      setCopied("Hãy đọc mã cho bạn bè");
    }
    window.setTimeout(() => setCopied(""), 1800);
  };

  const status = !waiting ? "Ván đang diễn ra. Bạn sẽ tự vào chơi khi ván này xong."
    : missing > 0 ? `Cần thêm ${missing} người để chơi chế độ này.`
      : !canStart ? "Số người này chưa được mở."
        : host ? "" : "Chờ chủ phòng bắt đầu.";

  return (
    <Desk className={styles.page}>
      <header className={styles.top}>
        <button type="button" className={theme.onMat} onClick={onExit}><SignOut size={18} weight="bold" aria-hidden="true" /> Rời phòng</button>
        <h1>Vẽ Đoán Từ</h1>
        <GalleryButton />
      </header>

      <div className={styles.table}>
        <section className={styles.people} aria-label="Người trong phòng">
          <div className={`${theme.paper} ${styles.ticket}`}>
            <span>Mã phòng</span>
            <strong data-room-code>{room.code}</strong>
            <button type="button" className={theme.button} onClick={() => void invite()}>
              <Copy size={18} weight="bold" aria-hidden="true" /> {copied || "Chép link mời"}
            </button>
          </div>
          <ul className={styles.cards}>
            {room.members.map((m) => (
              <PlayerCard key={m.id} seat={m.seat} name={m.name} away={!m.connected}
                note={!m.connected ? "mất kết nối" : [m.host && "chủ phòng", m.id === playerId && "bạn"].filter(Boolean).join(", ") || undefined} />
            ))}
            {waiting && room.members.length < room.maxPlayers && (
              <li className={styles.slot}>Còn {room.maxPlayers - room.members.length} chỗ trống</li>
            )}
          </ul>
          {!!room.queue?.length && (
            <div className={styles.queue}>
              <h2>Chờ ván sau</h2>
              <ul className={styles.cards}>
                {room.queue.map((m) => <PlayerCard key={m.id} seat={room.members.length + room.queue!.indexOf(m)} name={m.name} note={m.id === playerId ? "bạn" : undefined} />)}
              </ul>
            </div>
          )}
        </section>

        <section className={`${theme.paper} ${styles.setup}`} aria-label="Cách chơi">
          {rules}
          <footer className={styles.start}>
            <p role="status">{status}</p>
            {host && waiting && (
              <button type="button" className={theme.main} disabled={!canStart} onClick={onStart}>Bắt đầu vẽ</button>
            )}
          </footer>
        </section>
      </div>
    </Desk>
  );
}
