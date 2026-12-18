"use client";

import { Check, Crown, PencilSimple } from "@phosphor-icons/react";
import { SEAT_COLORS } from "@/core/room/room";
import { rankPlayers } from "../../logic/scoring";
import type { PlayerRow } from "../../logic/types";
import styles from "../layout.module.css";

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
    <aside className={styles.sidebar} aria-label="Danh sách người chơi">
      <div className={styles.sidebarHeader}>
        <span>Người chơi</span>
        <span className={styles.sidebarCount}>{players.length}</span>
      </div>
      <ul className={styles.playerList}>
        {ranked.map((entry, idx) => {
          const p = byId.get(entry.player.id)!;
          const isDrawer = p.id === drawerId;
          const isSelf = p.id === selfId;
          const avatarBg = SEAT_COLORS[p.seat % SEAT_COLORS.length] ?? "#ffc93c";
          const initial = (p.name.trim()[0] ?? "?").toUpperCase();

          return (
            <li
              key={p.id}
              aria-current={isDrawer ? "true" : undefined}
              className={[
                styles.playerRow,
                isDrawer ? styles.playerRowDrawer : "",
                p.guessed ? styles.playerRowGuessed : "",
                !p.connected ? styles.playerRowOffline : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className={styles.playerRank}>
                {idx === 0 && p.score > 0 ? (
                  <Crown size={15} weight="fill" aria-label="Hạng 1" />
                ) : (
                  `#${idx + 1}`
                )}
              </span>

              <span
                className={styles.playerAvatar}
                style={{ background: avatarBg }}
                aria-hidden="true"
              >
                {initial}
              </span>

              <div className={styles.playerMeta}>
                <div className={styles.playerNameRow}>
                  <span className={styles.playerName}>
                    {p.name}
                    {isSelf ? " (Bạn)" : ""}
                  </span>
                </div>
                <div className={styles.playerSubRow}>
                  <span className={styles.playerScore}>{p.score} điểm</span>
                  {p.turnDelta > 0 && (
                    <span className={styles.playerDelta}>+{p.turnDelta}</span>
                  )}
                </div>
              </div>

              <div className={styles.playerBadges}>
                {isDrawer && (
                  <span className={styles.drawerBadge} title="Đang vẽ">
                    <PencilSimple size={15} weight="fill" aria-hidden="true" />
                    <span>Vẽ</span>
                  </span>
                )}
                {!isDrawer && p.guessed && (
                  <span className={styles.guessedBadge} title="Đã đoán đúng">
                    <Check size={15} weight="bold" aria-hidden="true" />
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
