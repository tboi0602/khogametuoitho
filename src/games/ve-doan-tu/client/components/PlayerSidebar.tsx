"use client";

import { Check, PencilSimple } from "@phosphor-icons/react";
import { SEAT_COLORS } from "@/core/room/room";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import { rankPlayers } from "../../logic/scoring";
import type { PlayerRow } from "../../logic/types";
import styles from "./side.module.css";

type Props = {
  players: readonly PlayerRow[];
  drawerId: string;
  selfId: string;
  awayPlayerIds?: readonly string[];
};

export function PlayerSidebar({ players, drawerId, selfId, awayPlayerIds }: Props) {
  const ranked = rankPlayers(
    players.map((p) => ({
      player: { id: p.id, name: p.name, seat: p.seat },
      score: p.score,
      correctCount: p.correctCount,
    })),
  );
  const byId = new Map(players.map((p) => [p.id, p]));

  return (
    <section className={styles.roster} aria-label="Người chơi">
      <h2 className={styles.head}>Người chơi ({players.length})</h2>
      <ul className={styles.players}>
      {ranked.map((entry, idx) => {
        const p = byId.get(entry.player.id)!;
        const away = !p.connected || awayPlayerIds?.includes(p.id);
        const isDrawer = !away && p.id === drawerId;
        return (
          <li key={p.id} aria-current={isDrawer ? "true" : undefined}
            className={[styles.player, isDrawer ? styles.drawing : "", away ? styles.away : ""].join(" ")}
            style={{ "--pencil": SEAT_COLORS[p.seat % SEAT_COLORS.length] } as React.CSSProperties}>
            <span className={`${styles.rank} ${idx === 0 && p.score > 0 ? styles.top : ""}`}>{idx + 1}</span>
            <span className={styles.face}>
              <AnimalAvatar name={p.name} size={38} />
            </span>
            <span className={styles.who}>
              <span className={styles.name}>{p.name}{p.id === selfId ? " (bạn)" : ""}</span>
              {away && <small className={styles.offline}>Mất kết nối</small>}
              <span className={styles.score}>
                {p.score}{p.turnDelta > 0 && <small>+{p.turnDelta}</small>}
              </span>
            </span>
            {isDrawer && <span className={styles.mark}><PencilSimple size={15} weight="fill" aria-label="đang vẽ" /></span>}
            {!away && !isDrawer && p.guessed && <span className={`${styles.mark} ${styles.solved}`}><Check size={15} weight="bold" aria-label="đã đoán đúng" /></span>}
          </li>
        );
      })}
      </ul>
    </section>
  );
}
