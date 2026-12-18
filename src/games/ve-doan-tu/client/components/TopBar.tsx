"use client";

import { Clock, X } from "@phosphor-icons/react";
import type { Phase } from "../../logic/types";
import { CATEGORY_LABELS, type WordCategoryId } from "../../logic/words/categories";
import styles from "../layout.module.css";

type Props = {
  phase: Phase;
  round: number;
  rounds: number;
  turn: number;
  turns: number;
  category: WordCategoryId | null;
  word: string | null;
  mask: string;
  secondsLeft: number | null;
  totalSeconds: number;
  isDrawer: boolean;
  onExit: () => void;
};

export function TopBar({
  phase,
  round,
  rounds,
  turn,
  turns,
  category,
  word,
  mask,
  secondsLeft,
  totalSeconds,
  isDrawer,
  onExit,
}: Props) {
  const urgent = phase === "drawing" && secondsLeft !== null && secondsLeft <= 10;
  const pct =
    secondsLeft !== null && totalSeconds > 0
      ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100))
      : 0;

  return (
    <header className={styles.topBar}>
      <div className={styles.topLeft}>
        <button
          type="button"
          className={styles.exitBtn}
          onClick={onExit}
          aria-label="Rời phòng"
          title="Rời phòng"
        >
          <X size={18} weight="bold" aria-hidden="true" />
          <span>Rời</span>
        </button>
        <div className={styles.roundBadge}>
          Vòng {round}/{rounds} · Lượt {turn}/{turns}
        </div>
      </div>

      <div className={styles.wordDisplay}>
        {category && (
          <span className={styles.categoryPill}>{CATEGORY_LABELS[category]}</span>
        )}
        {phase === "picking" && (
          <span className={styles.wordPrompt}>
            {isDrawer ? "Chọn từ để vẽ" : "Đang chọn từ…"}
          </span>
        )}
        {(phase === "drawing" || phase === "reveal") && (
          <span
            className={word ? styles.wordRevealed : styles.wordMasked}
            aria-label={word ? `Từ bí mật: ${word}` : "Từ đang được ẩn"}
          >
            {word ?? mask}
          </span>
        )}
        {phase === "final" && (
          <span className={styles.wordPrompt}>Kết thúc trận đấu!</span>
        )}
      </div>

      <div className={styles.topRight}>
        {secondsLeft !== null && (
          <div className={`${styles.timerBox} ${urgent ? styles.timerUrgent : ""}`}>
            <Clock size={17} weight="bold" aria-hidden="true" />
            <span className={styles.timerValue}>{secondsLeft}s</span>
            <div className={styles.timerTrack} aria-hidden="true">
              <div className={styles.timerFill} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
