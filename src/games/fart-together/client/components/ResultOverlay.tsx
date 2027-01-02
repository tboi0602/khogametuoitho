"use client";

import type { FartTogetherView } from "../../logic/types";
import { HippoAvatar } from "../rendering/characters/hippo/HippoAvatar";
import s from "./menu.module.css";

function formatClockPrecise(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const rem = seconds % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${m}:${String(whole).padStart(2, "0")}.${tenths}`;
}

export function ResultOverlay({
  view,
  localPlayerId,
  canRematch,
  rematching,
  onRematch,
  onExit,
}: {
  view: FartTogetherView;
  localPlayerId: string;
  canRematch: boolean;
  rematching: boolean;
  onRematch: () => void;
  onExit: () => void;
}) {
  const totalTime = view.finishTime ?? view.elapsed;
  const escapedCroc = view.crocBites === 0;
  const rank: "S" | "A" | "B" = view.deaths === 0 && escapedCroc ? "S" : view.deaths <= 2 ? "A" : "B";

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-label="Kết quả chặng đua">
      <div className={s.main}>
        <p className={s.kicker}>FART TOGETHER · VỀ ĐÍCH THÀNH CÔNG!</p>
        <div className={s.rankRow}>
          <span className={s.rankMedal} data-rank={rank} aria-label={`Hạng ${rank}`}>
            {rank}
          </span>
          <p className={s.time}>{formatClockPrecise(totalTime)}</p>
        </div>
        <div className={s.summaryChips}>
          <span>Đồng nhịp: {view.syncCount}</span>
          <span>Chìm bè: {view.deaths}</span>
          <span>{escapedCroc ? "Thoát cá sấu nguyên vẹn" : `Cá sấu ngạm: ${view.crocBites}`}</span>
        </div>

        <nav className={s.options} aria-label="Sau trận đấu">
          {canRematch && (
            <button type="button" className={s.option} data-main="true" disabled={rematching} onClick={onRematch}>
              {rematching ? "Đang tạo ván…" : "Chơi lại"}
            </button>
          )}
          <button type="button" className={s.option} data-main={!canRematch ? "true" : undefined} onClick={onExit}>
            Về sảnh
          </button>
        </nav>
      </div>

      <aside className={s.side}>
        <div className={s.group}>
          <p className={s.label}>Đội bè ({view.hippos.length} hà mã)</p>
          <ul className={s.results}>
            {view.hippos.map((h) => (
              <li key={h.playerId} className={h.playerId === localPlayerId ? s.self : undefined}>
                <HippoAvatar skin={h.skin} size={36} />
                <div className={s.resultName}>
                  <strong>{h.name}</strong>
                  <small>
                    Đồng nhịp {h.syncs} · Tát {h.slaps} · Sự cố {h.poops}
                  </small>
                </div>
                <span className={s.resultStat}>{h.farts} cú xì</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
