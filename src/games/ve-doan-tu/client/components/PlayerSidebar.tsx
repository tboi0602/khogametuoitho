"use client";

import { Check, Crown, PencilSimple } from "@phosphor-icons/react";
import { SEAT_COLORS } from "@/core/room/room";
import { AnimalAvatar } from "../avatars/AnimalAvatar";
import { rankPlayers } from "../../logic/scoring";
import type { PlayerRow } from "../../logic/types";
import styles from "./side.module.css";

type Props = {
  players: readonly PlayerRow[];
  drawerId: string;
  selfId: string;
};

export function PlayerSidebar({ players, drawerId, selfId }: Props) {
  const ranked = rankPlayers(
    players.map((p) => ({
      player: { id: p.id, name: p.name, seat: p.seat },
      score: p.score,
      correctCount: p.correctCount,
    })),
  );
  const byId = new Map(players.map((p) => [p.id, p]));

  return (
    <ul className={styles.players} aria-label="Người chơi">
      {ranked.map((entry, idx) => {
        const p = byId.get(entry.player.id)!;
        const isDrawer = p.id === drawerId;
        return (
          <li key={p.id} aria-current={isDrawer ? "true" : undefined}
            className={[styles.player, isDrawer ? styles.drawing : "", p.connected ? "" : styles.away].join(" ")}
            style={{ "--pencil": SEAT_COLORS[p.seat % SEAT_COLORS.length] } as React.CSSProperties}>
            <span className={styles.face}>
              <AnimalAvatar name={p.name} seat={p.seat} />
              <span className={styles.rank}>
                {idx === 0 && p.score > 0 ? <Crown size={12} weight="fill" aria-label="Hạng 1" /> : idx + 1}
              </span>
            </span>
            <span className={styles.who}>
              <span className={styles.name}>{p.name}{p.id === selfId ? " (bạn)" : ""}</span>
              <span className={styles.score}>
                {p.score}{p.turnDelta > 0 && <small>+{p.turnDelta}</small>}
              </span>
            </span>
            {isDrawer && <PencilSimple size={18} weight="fill" aria-label="đang vẽ" />}
            {!isDrawer && p.guessed && <Check className={styles.solved} size={18} weight="bold" aria-label="đã đoán đúng" />}
          </li>
        );
      })}
    </ul>
  );
}
