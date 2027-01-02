"use client";

import { Fire, FlagCheckered, Lightning, WarningCircle } from "@phosphor-icons/react";
import { FINISH_PROGRESS } from "../../logic/physics";
import type { CourseData, FartTogetherView } from "../../logic/types";
import { HippoAvatar } from "../rendering/characters/hippo/HippoAvatar";
import s from "./hud.module.css";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/**
 * Clean, frameless 3D HUD styled after Lật Đật's SoloHud + FighterBoard + PlayerHealth,
 * enhanced with interactive checkpoint milestones and screen-edge Croc/Turbo atmosphere.
 * Zero tutorial text or prose sentences during gameplay; press ESC for guide & settings.
 */
export function Hud({
  view,
  course,
  localPlayerId,
}: {
  view: FartTogetherView;
  course: CourseData;
  localPlayerId: string;
}) {
  const pct = Math.min(100, Math.max(0, Math.round((view.progress / FINISH_PROGRESS) * 100)));
  const turbo = view.raft.turboTime > 0;
  const hpRatio = Math.max(0, Math.min(1, view.raft.hp / Math.max(1, view.raft.maxHp)));
  const vignetteMode = view.croc.active ? "croc" : turbo ? "turbo" : undefined;

  return (
    <div className={s.hudLayer} aria-live="polite">
      {/* Subtle atmospheric screen-edge vignette for Crocodile chase or Turbo */}
      <div className={s.vignette} data-mode={vignetteMode} aria-hidden="true" />

      {/* Top-center: big outlined clock + glossy checkpoint milestone river track */}
      <div className={s.topCenter}>
        <time className={s.raceClock} role="timer">
          {formatClock(view.elapsed)}
        </time>
        <div className={s.progressWrap}>
          <div className={s.progressTrack} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <i className={s.progressFill} style={{ width: `${pct}%` }} />
            {course.checkpoints
              .filter((cp) => cp.index > 0)
              .map((cp) => {
                const posPct = Math.min(97, Math.max(4, (cp.progress / FINISH_PROGRESS) * 100));
                return (
                  <span
                    key={cp.index}
                    className={s.cpNode}
                    data-passed={cp.index <= view.checkpointIndex}
                    style={{ left: `${posPct}%` }}
                  />
                );
              })}
            <span className={s.raftCursor} style={{ left: `${pct}%` }} />
          </div>
          <div className={s.progressMeta}>
            <span>
              <FlagCheckered size={13} weight="fill" /> {view.checkpointIndex}/{view.checkpointTotal}
            </span>
            {view.syncCount > 0 && (
              <span>
                <Lightning size={13} weight="fill" color="#ffdc69" /> {view.syncCount}
              </span>
            )}
            <span>{pct}%</span>
          </div>
        </div>
      </div>

      {/* Top-left: frosted dark-navy Crew Board (auto 2-column compact grid for 5–8 players!) */}
      <aside className={s.crewBoard} data-many={view.hippos.length > 4} aria-label="Đội bè">
        <ul className={s.crewList}>
          {view.hippos.map((h) => {
            const isMe = h.playerId === localPlayerId;
            const gasPct = turbo ? 100 : Math.round(h.gas);
            return (
              <li
                key={h.playerId}
                className={s.crewRow}
                data-self={isMe}
                data-farting={h.farting || undefined}
                data-poop={h.poopAnim > 0 || undefined}
              >
                <span className={s.crewAvatar}>
                  <HippoAvatar
                    skin={h.skin}
                    size={24}
                    straining={h.farting || h.strain > 0.05}
                    blushing={h.poopAnim > 0 || h.strain > 0.15}
                  />
                </span>
                <div className={s.crewData}>
                  <div className={s.crewLine}>
                    <strong title={h.name}>{h.name}</strong>
                    <small>{turbo ? "MAX" : `${gasPct}%`}</small>
                  </div>
                  <div className={s.gasTrack}>
                    <i
                      className={s.gasFill}
                      data-low={!turbo && gasPct < 25}
                      data-turbo={turbo}
                      style={{ width: `${gasPct}%` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Dynamic alert pill ONLY when crocodile chases or turbo is active */}
      {(view.croc.active || turbo) && (
        <div className={s.dynamicAlerts}>
          {view.croc.active && (
            <span className={`${s.alertBadge} ${s.alertCroc}`} role="alert">
              <WarningCircle size={16} weight="fill" /> CÁ SẤU!
            </span>
          )}
          {turbo && (
            <span className={`${s.alertBadge} ${s.alertTurbo}`}>
              <Fire size={15} weight="fill" /> TURBO {view.raft.turboTime.toFixed(1)}s
            </span>
          )}
        </div>
      )}

      {/* Bottom-center: glossy Lật Đật PlayerHealth-style Raft Durability bar */}
      <div
        className={s.raftHealth}
        role="meter"
        aria-label="Độ bền bè"
        aria-valuemin={0}
        aria-valuenow={view.raft.hp}
        aria-valuemax={view.raft.maxHp}
        data-low={view.raft.hp <= 1}
      >
        <i className={s.raftHealthFill} style={{ transform: `scaleX(${hpRatio})` }} />
        <svg className={s.raftHealthHeart} viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M16 28C12 25 2 18 2 10C2 2 12 1 16 7C20 1 30 2 30 10C30 18 20 25 16 28Z"
            fill="#ff5267"
            stroke="#102838"
            strokeWidth="2.8"
          />
          <path d="M7 11Q7 8 10 8" fill="none" stroke="#ffe0d9" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
        <strong>
          {view.raft.hp} / {view.raft.maxHp}
        </strong>
      </div>
    </div>
  );
}
