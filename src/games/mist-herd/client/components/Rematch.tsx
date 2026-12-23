import { useState } from "react";
import {
  CaretDown,
  CaretUp,
  Crown,
  ShieldSlash,
  Trophy,
} from "@phosphor-icons/react";
import type { View } from "../../logic/rules";
import type { PlayerRoundStats } from "../../logic/scoring";
import { wonRound } from "../outcome";
import styles from "./rematch.module.css";

function statLine(p: PlayerRoundStats) {
  if (p.role === "hunter") {
    const parts = [`${p.catches} bắt`];
    if (p.wrongShots > 0) parts.push(`${p.wrongShots} nhầm`);
    if (p.barricaded) parts.push("Chốt cửa");
    return parts.join(" · ");
  }
  const parts: string[] = [];
  if (p.kills > 0) parts.push(`${p.kills} hạ`);
  if (p.berries > 0) parts.push(`${p.berries} quả`);
  if (p.reachedNight) parts.push("Tới đêm");
  else if (p.cause === "starved") parts.push("Đói");
  else if (p.cause === "shot") parts.push("Bị bắn");
  return parts.length ? parts.join(" · ") : `${p.survivedSec}s`;
}

export function Rematch({
  view,
  local,
  onVote,
}: {
  view: View;
  local: boolean;
  onVote?: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  if (!view.winner) return null;
  const { count, total, voted } = view.rematch;
  const won = wonRound(view);
  const Icon = won ? Trophy : ShieldSlash;
  const summary = view.summary;
  const myId = view.roster.find((p) => p.me)?.id;
  const reason =
    view.winner === "herd"
      ? "Đàn hươu đã hạ hết thợ săn"
      : view.remaining
        ? "Thợ săn đã sống sót qua đêm"
        : !view.hunter && view.food <= 0
          ? "Bạn đã bị đói chết"
          : view.starved
            ? "Hươu giả đã bị đói chết"
            : "Thợ săn đã tìm ra hết hươu giả";
  return (
    <section className={styles.banner} data-won={won} aria-label="Kết quả ván">
      <div role="status" className={styles.head}>
        <strong>
          <Icon size={28} weight="fill" aria-hidden="true" />
          {won ? "Bạn thắng!" : "Bạn thua!"}
        </strong>
        <span>{reason}</span>
      </div>

      {summary && summary.players.length > 0 && (
        <div className={styles.board}>
          <button
            type="button"
            className={styles.boardToggle}
            aria-expanded={expanded}
            onClick={(e) => {
              e.currentTarget.blur();
              setExpanded((prev) => !prev);
            }}
          >
            <span>Bảng điểm phòng · Ván {summary.round}</span>
            {expanded ? <CaretUp size={14} /> : <CaretDown size={14} />}
          </button>
          {expanded && (
            <ul className={styles.list}>
              {summary.players.map((p, index) => {
                const isMe = p.id === myId;
                const isMvp = p.id === summary.mvpId;
                return (
                  <li key={p.id} data-me={isMe} data-mvp={isMvp}>
                    <span className={styles.rank}>#{index + 1}</span>
                    <div className={styles.who}>
                      <div className={styles.nameRow}>
                        <b>
                          {p.name}
                          {isMe ? " (Bạn)" : ""}
                        </b>
                        {isMvp && (
                          <span className={styles.mvp} title="MVP ván đấu">
                            <Crown size={12} weight="fill" aria-hidden="true" />
                            MVP
                          </span>
                        )}
                        {p.badge && (
                          <span className={styles.badge}>{p.badge}</span>
                        )}
                      </div>
                      <span className={styles.meta}>
                        {p.role === "hunter" ? "Thợ săn" : "Hươu"} · {statLine(p)}
                      </span>
                    </div>
                    <div className={styles.points}>
                      <span className={styles.gain}>+{p.roundPoints}</span>
                      <strong>
                        {p.totalPoints}đ<em>{p.wins}T</em>
                      </strong>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className={styles.footer}>
        {onVote ? (
          <button
            type="button"
            className={styles.voteBtn}
            aria-pressed={voted}
            onClick={(e) => {
              e.currentTarget.blur();
              onVote();
            }}
          >
            {voted ? "Đã đồng ý" : "Chơi lại · Enter"}
            {!local &&
              (total < 2 ? " · Chờ đủ 2 người" : " · " + count + "/" + total)}
          </button>
        ) : (
          <small aria-live="polite">
            {voted ? "Đã đồng ý" : "Chơi lại · Enter"}
            {!local &&
              (total < 2 ? " · Chờ đủ 2 người" : " · " + count + "/" + total)}
          </small>
        )}
      </div>
    </section>
  );
}
