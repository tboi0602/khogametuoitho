"use client";

import { Crown, Sparkle } from "@phosphor-icons/react";
import { rankPlayers } from "../../logic/scoring";
import type { PlayerRow, WordChoice } from "../../logic/types";
import { CATEGORY_LABELS } from "../../logic/words/categories";
import styles from "../layout.module.css";

export function WordPickerOverlay({
  choices,
  drawerName,
  secondsLeft,
  onPick,
}: {
  choices: readonly WordChoice[] | null;
  drawerName: string;
  secondsLeft: number | null;
  onPick: (index: number) => void;
}) {
  return (
    <div className={styles.boardOverlay}>
      <div className={styles.overlayCard}>
        {choices ? (
          <>
            <p className={styles.overlayKicker}>
              <Sparkle size={16} weight="fill" aria-hidden="true" /> Lượt vẽ của bạn
              {secondsLeft !== null ? ` · ${secondsLeft}s` : ""}
            </p>
            <h2>Chọn 1 từ để vẽ</h2>
            <div className={styles.choiceGrid}>
              {choices.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  className={styles.choiceBtn}
                  onClick={() => onPick(idx)}
                >
                  <span className={styles.choiceText}>{c.text}</span>
                  <span className={styles.choiceCat}>{CATEGORY_LABELS[c.category]}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className={styles.overlayKicker}>Chuẩn bị đoán</p>
            <h2>{drawerName} đang chọn từ…</h2>
          </>
        )}
      </div>
    </div>
  );
}

export function TurnSummaryOverlay({
  word,
  players,
  drawerId,
  secondsLeft,
}: {
  word: string | null;
  players: readonly PlayerRow[];
  drawerId: string;
  secondsLeft: number | null;
}) {
  const sorted = [...players].sort((a, b) => b.turnDelta - a.turnDelta || b.score - a.score);
  return (
    <div className={styles.boardOverlay}>
      <div className={styles.overlayCard}>
        <p className={styles.overlayKicker}>
          Hết lượt{secondsLeft !== null ? ` · Lượt kế sau ${secondsLeft}s` : ""}
        </p>
        <h2>Từ bí mật: {word ?? "—"}</h2>
        <ul className={styles.summaryList}>
          {sorted.map((p) => (
            <li key={p.id} className={styles.summaryRow}>
              <span>
                {p.name}
                {p.id === drawerId ? " (Người vẽ)" : ""}
              </span>
              <strong className={p.turnDelta > 0 ? styles.summaryGain : styles.summaryZero}>
                {p.turnDelta > 0 ? `+${p.turnDelta}` : "0"}
              </strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function FinalPodiumOverlay({
  players,
  abortedReason,
  onNextRound,
  rematchError,
  rematchPending,
  onExit,
}: {
  players: readonly PlayerRow[];
  abortedReason: string | null;
  onNextRound?: () => void;
  rematchError: string;
  rematchPending: boolean;
  onExit: () => void;
}) {
  const ranked = rankPlayers(
    players.map((p) => ({
      player: { id: p.id, name: p.name, seat: p.seat },
      score: p.score,
      correctCount: p.correctCount,
    })),
  );

  return (
    <div className={styles.boardOverlay}>
      <div className={`${styles.overlayCard} ${styles.finalCard}`}>
        <p className={styles.overlayKicker}>
          <Crown size={18} weight="fill" aria-hidden="true" /> Bảng xếp hạng chung cuộc
        </p>
        <h2>{abortedReason ? "Trận đấu tạm dừng" : `${ranked[0]?.player.name ?? "Người chơi"} chiến thắng!`}</h2>
        {abortedReason && <p className={styles.abortNote}>{abortedReason}</p>}

        <ol className={styles.finalList}>
          {ranked.map((entry, idx) => (
            <li key={entry.player.id} className={styles.finalRow}>
              <span className={styles.finalRank}>#{idx + 1}</span>
              <span className={styles.finalName}>{entry.player.name}</span>
              <span className={styles.finalCorrect}>{entry.correctCount} lần đoán đúng</span>
              <strong className={styles.finalScore}>{entry.score} điểm</strong>
            </li>
          ))}
        </ol>

        <div className="button-row" style={{ justifyContent: "center", marginTop: 16 }}>
          {onNextRound ? (
            <button type="button" className="button primary" onClick={onNextRound} disabled={rematchPending}>
              {rematchPending ? "Đang mở ván mới…" : "Chơi ván mới"}
            </button>
          ) : (
            <p className={styles.waitHostNote}>Chờ chủ phòng bắt đầu ván mới…</p>
          )}
          <button type="button" className="button secondary" onClick={onExit}>
            Rời phòng
          </button>
        </div>
        {rematchError && <p role="status">{rematchError}</p>}
      </div>
    </div>
  );
}
