"use client";

import { useEffect, useRef } from "react";
import type { Op } from "../../../logic/canvas-ops";
import type { RelayView } from "../../../logic/relay/types";
import styles from "../relay.module.css";
import { ChainStrip } from "./ChainStrip";

export function RecapStage({ recap, drawings, nameOf, total, leader, leaderName, onNext, onFinish }: {
  recap: NonNullable<RelayView["recap"]>;
  drawings: ReadonlyMap<string, readonly Op[]>;
  nameOf: (id: string) => string;
  total: number;
  leader: boolean;
  leaderName: string;
  onNext: () => void;
  onFinish: () => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  const chain = recap.chains[recap.chain];
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    end.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "end" });
  }, [recap.chain, recap.shown]);
  if (!chain) return null;
  const lastEntry = recap.shown >= recap.entries;
  return (
    <section className={styles.recap}>
      <h1>Từ của {nameOf(chain.ownerId)} <span>{recap.chain + 1}/{total}</span></h1>
      <ChainStrip key={recap.chain} chain={chain} drawings={drawings} nameOf={nameOf} />
      <div ref={end} className={styles.recapBar}>
        {leader ? (
          <>
            <button type="button" className="button primary" onClick={onNext}>
              {!lastEntry ? "Xem tiếp" : recap.chain + 1 < total ? "Người kế tiếp" : "Mở album"}
            </button>
            <button type="button" className="button secondary" onClick={onFinish}>Bỏ qua, mở album</button>
          </>
        ) : <p className={styles.status}>Tự chuyển sau vài giây. {leaderName} có thể bấm để xem nhanh hơn.</p>}
      </div>
    </section>
  );
}
