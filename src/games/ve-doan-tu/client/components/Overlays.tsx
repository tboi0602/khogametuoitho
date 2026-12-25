"use client";

import type { ReactNode } from "react";
import { Crown } from "@phosphor-icons/react";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import { rankPlayers } from "../../logic/scoring";
import type { PlayerRow, WordChoice } from "../../logic/types";
import { CATEGORY_LABELS } from "../../logic/words/categories";
import styles from "./overlays.module.css";

function Overlay({ children }: { children: ReactNode }) {
  return <div className={styles.overlay}><div className={styles.card}>{children}</div></div>;
}

export function WordPickerOverlay({ choices, drawerName, onPick }: {
  choices: readonly WordChoice[] | null;
  drawerName: string;
  onPick: (index: number) => void;
}) {
  if (!choices) return <Overlay><h2 style={{ margin: 0 }}>{drawerName} đang chọn từ…</h2></Overlay>;
  return (
    <Overlay>
      <h2>Bạn muốn vẽ gì?</h2>
      <div className={styles.choices}>
        {choices.map((c, idx) => (
          <button key={c.id} type="button" className={styles.choice} data-choice onClick={() => onPick(idx)}>
            <strong>{c.text}</strong>
            <span>{CATEGORY_LABELS[c.category]}</span>
          </button>
        ))}
      </div>
    </Overlay>
  );
}

export function TurnSummaryOverlay({ word, players, drawerId }: {
  word: string | null;
  players: readonly PlayerRow[];
  drawerId: string;
}) {
  const sorted = [...players].sort((a, b) => b.turnDelta - a.turnDelta || b.score - a.score);
  return (
    <Overlay>
      <p className={styles.lead}>Đáp án là</p>
      <h2>{word ?? "—"}</h2>
      <ul className={styles.rows}>
        {sorted.map((p) => (
          <li key={p.id}>
            <AnimalAvatar name={p.name} seat={p.seat} size={32} />
            <span>{p.name} {p.id === drawerId && <small>người vẽ</small>}</span>
            <strong className={p.turnDelta > 0 ? styles.gain : undefined}>{p.turnDelta > 0 ? `+${p.turnDelta}` : "0"}</strong>
          </li>
        ))}
      </ul>
    </Overlay>
  );
}

export function FinalPodiumOverlay({ players, abortedReason, actions }: {
  players: readonly PlayerRow[];
  abortedReason: string | null;
  actions: ReactNode;
}) {
  const ranked = rankPlayers(
    players.map((p) => ({
      player: { id: p.id, name: p.name, seat: p.seat },
      score: p.score,
      correctCount: p.correctCount,
    })),
  );
  const [first, second] = ranked;
  const tied = first && second && first.score === second.score && first.correctCount === second.correctCount;
  return (
    <Overlay>
      <h2>{abortedReason ? "Ván đấu dừng giữa chừng" : tied ? "Hoà nhau!" : `${first?.player.name ?? "Người chơi"} thắng!`}</h2>
      {abortedReason && <p className={styles.lead}>{abortedReason}</p>}
      <ol className={styles.rows}>
        {ranked.map((entry, idx) => (
          <li key={entry.player.id} className={idx === 0 ? styles.first : undefined}>
            <b>{idx === 0 ? <Crown size={22} weight="fill" aria-label="1" /> : idx + 1}</b>
            <AnimalAvatar name={entry.player.name} seat={entry.player.seat} size={32} />
            <span>{entry.player.name} <small>đoán đúng {entry.correctCount}</small></span>
            <strong>{entry.score} điểm</strong>
          </li>
        ))}
      </ol>
      {actions}
    </Overlay>
  );
}
