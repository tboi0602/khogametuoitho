"use client";

import { useEffect, useState } from "react";
import type { Op } from "../../../logic/canvas-ops";
import { Whiteboard } from "../../drawing/Whiteboard";
import styles from "../relay.module.css";

/** Nobody watches live, so strokes are sent in larger batches. */
const FLUSH_MS = 250;
const NO_OPS: readonly Op[] = [];

type Props = {
  prompt: string;
  submitted: boolean;
  timeUp: boolean;
  onDraw: (ops: Op[]) => { ops: readonly Op[]; full: boolean };
  onFinish: (delayMs: number) => void;
};

export function DrawStage({ prompt, submitted, timeUp, onDraw, onFinish }: Props) {
  const [board, setBoard] = useState<{ ops: readonly Op[]; full: boolean }>({ ops: NO_OPS, full: false });
  const [done, setDone] = useState(false);
  const locked = submitted || done || timeUp;

  // The stroke in progress reaches the board within one flush.
  useEffect(() => {
    if (done || timeUp) onFinish(FLUSH_MS + 100);
  }, [done, timeUp, onFinish]);

  return (
    <section className={styles.drawStage}>
      <div className={styles.promptRow}>
        <h1><span>Hãy vẽ</span> {prompt}</h1>
        <button type="button" className="button primary" disabled={locked || !board.ops.length} onClick={() => setDone(true)}>
          Vẽ xong
        </button>
      </div>
      <Whiteboard ops={board.ops} canDraw={!locked && !board.full} drawerName="" flushMs={FLUSH_MS}
        onEmitOps={(ops) => setBoard(onDraw(ops))}
        status={submitted ? "Đã nhận tranh. Chờ mọi người hoàn thành…" : locked ? "Đang gửi tranh…"
          : "Tranh đã dùng hết số nét cho phép. Bấm “Vẽ xong” để nộp."} />
    </section>
  );
}
