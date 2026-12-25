"use client";

import { useEffect, useState } from "react";
import type { Op } from "../../../logic/canvas-ops";
import type { RelayView } from "../../../logic/relay/types";
import { seamAfter } from "../../drawing/render/stitch";
import { Whiteboard } from "../../drawing/Whiteboard";
import theme from "../../theme/theme.module.css";
import styles from "../relay.module.css";

/** Nobody watches live, so strokes are sent in larger batches. */
const FLUSH_MS = 250;
const NO_OPS: readonly Op[] = [];

type Props = {
  above: RelayView["above"];
  drawings: ReadonlyMap<string, readonly Op[]>;
  /** Someone else draws the part below. */
  continues: boolean;
  stitched: boolean;
  submitted: boolean;
  timeUp: boolean;
  onDraw: (ops: Op[]) => { ops: readonly Op[]; full: boolean };
  onFinish: (delayMs: number) => void;
};

/** Waits for the strip to continue from, then hands over the board. */
export function DrawStage(props: Props) {
  const { above, drawings, timeUp, submitted, onFinish } = props;
  const loaded = !above || above.every(({ id, total }) => (drawings.get(id)?.length ?? 0) >= total);
  // Still hand in an empty part if the strip never arrived.
  useEffect(() => {
    if (!loaded && timeUp && !submitted) onFinish(0);
  }, [loaded, timeUp, submitted, onFinish]);
  if (!loaded) return <p className={styles.waiting} role="status">Đang lấy mép tranh của người trước…</p>;
  return <Board {...props} />;
}

function Board({ above, drawings, stitched, continues, submitted, timeUp, onDraw, onFinish }: Props) {
  const [seam] = useState(() => above && seamAfter(above.map(({ id }) => drawings.get(id) ?? NO_OPS)));
  const [board, setBoard] = useState<{ ops: readonly Op[]; full: boolean }>({ ops: NO_OPS, full: false });
  const [done, setDone] = useState(false);
  const locked = submitted || done || timeUp;

  // The stroke in progress reaches the board within one flush.
  useEffect(() => {
    if (done || timeUp) onFinish(FLUSH_MS + 100);
  }, [done, timeUp, onFinish]);

  const finish = (
    <button type="button" className={theme.main} disabled={locked || !board.ops.length} onClick={() => setDone(true)}>Vẽ xong</button>
  );
  return (
    <>
      <Whiteboard stitched={stitched} ops={board.ops} canDraw={!locked && !board.full} flushMs={FLUSH_MS} seam={seam} continues={continues}
        onEmitOps={(ops) => setBoard(onDraw(ops))} action={finish}
        status={submitted ? "Đã nhận tranh. Chờ mọi người vẽ xong…" : locked ? "Đang gửi tranh…" : "Tranh đã dùng hết số nét cho phép."} />
      {board.full && !locked && <div className={styles.fullBoard}>{finish}</div>}
    </>
  );
}
