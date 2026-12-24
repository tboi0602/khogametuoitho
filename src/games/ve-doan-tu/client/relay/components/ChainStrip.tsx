import type { Op } from "../../../logic/canvas-ops";
import type { RecapChain } from "../../../logic/relay/types";
import { DrawingCanvas } from "../../drawing/DrawingCanvas";
import { NO_GUESS } from "../../export/slides";
import styles from "../relay.module.css";

/** Original word, drawing, guess, drawing… in the order they were made. */
export function ChainStrip({ chain, drawings, nameOf }: {
  chain: RecapChain;
  drawings: ReadonlyMap<string, readonly Op[]>;
  nameOf: (id: string) => string;
}) {
  return (
    <ol className={styles.strip}>
      {chain.entries.map((entry, index) => {
        const name = nameOf(entry.playerId);
        if (entry.kind === "text") {
          return (
            <li key={index} className={styles.textEntry}>
              <span>{index === 0 ? `Từ gốc của ${name}` : `${name} đoán`}</span>
              <strong>{entry.skipped ? NO_GUESS : entry.text}</strong>
            </li>
          );
        }
        const ops = drawings.get(entry.id);
        return (
          <li key={index} className={styles.drawingEntry}>
            <span>{name} vẽ</span>
            {!entry.total ? <p>Chưa kịp vẽ nét nào</p>
              : (ops?.length ?? 0) < entry.total ? <p role="status">Đang tải tranh…</p>
                : <DrawingCanvas ops={ops!} label={`Tranh của ${name}`} />}
          </li>
        );
      })}
    </ol>
  );
}
