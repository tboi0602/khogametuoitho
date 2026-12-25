"use client";

import { useEffect, useRef } from "react";
import type { Op } from "../../../logic/canvas-ops";
import type { RelayView } from "../../../logic/relay/types";
import type { GameMode } from "../../../logic/types";
import { ShowButtons, type ShowExport } from "../../export/ShowExport";
import { slidesFor } from "../../export/slides";
import theme from "../../theme/theme.module.css";
import styles from "../relay.module.css";
import { ChainStrip } from "./ChainStrip";
import { StitchedPicture } from "./StitchedPicture";

export function RecapStage({ job, mode, parts, recap, drawings, nameOf, total, leader, leaderName, secondsLeft, onNext, onFinish }: {
  job: ShowExport;
  mode: GameMode;
  /** Parts in a finished stitched picture. */
  parts: number;
  recap: NonNullable<RelayView["recap"]>;
  drawings: ReadonlyMap<string, readonly Op[]>;
  nameOf: (id: string) => string;
  total: number;
  leader: boolean;
  leaderName: string;
  /** Until the reveal moves on by itself. */
  secondsLeft: number | null;
  onNext: () => void;
  onFinish: () => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  const chain = recap.chains[recap.chain];
  useEffect(() => {
    // A stitched picture fits the screen and grows in place.
    if (mode === "stitch") return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    end.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "end" });
  }, [mode, recap.chain, recap.shown]);
  if (!chain) return null;
  const lastEntry = recap.shown >= recap.entries;
  const ready = lastEntry && chain.entries.every(entry =>
    entry.kind === "text" || (drawings.get(entry.id)?.length ?? 0) >= entry.total);
  const nextUp = !lastEntry ? "Xem tiếp" : recap.chain + 1 < total ? "Người kế tiếp" : "Mở album";
  return (
    <section className={styles.recap}>
      <h1>Từ của {nameOf(chain.ownerId)} <span>{recap.chain + 1}/{total}</span></h1>
      {mode === "stitch"
        ? <StitchedPicture key={recap.chain} chain={chain} drawings={drawings} nameOf={nameOf} slots={parts} />
        : <ChainStrip key={recap.chain} chain={chain} drawings={drawings} nameOf={nameOf} />}
      <div ref={end} className={styles.recapBar}>
        {secondsLeft !== null && (
          <p className={styles.countdown} role="timer">{nextUp} sau <strong>{secondsLeft}</strong> giây</p>
        )}
        {leader ? (
          <>
            <button type="button" className={theme.main} onClick={onNext}>{nextUp}</button>
            <button type="button" className={theme.onMat} onClick={onFinish}>Bỏ qua, mở album</button>
          </>
        ) : <p className={styles.status}>{leaderName} có thể bấm để xem nhanh hơn.</p>}
        {(lastEntry || job.progress !== null) && (
          <ShowButtons job={job} title={`tu-cua-${nameOf(chain.ownerId)}`} disabled={!ready}
            slides={slidesFor(mode, chain, nameOf, id => drawings.get(id) ?? [], true)} />
        )}
        {job.message && <p role="status" className={styles.status}>{job.message}</p>}
      </div>
    </section>
  );
}
