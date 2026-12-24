import type { Op } from "../../../logic/canvas-ops";
import type { RecapChain } from "../../../logic/relay/types";
import { StitchedCanvas } from "../../drawing/StitchedCanvas";
import { stitchedHeight } from "../../drawing/render/stitch";
import { CANVAS_WIDTH } from "../../../logic/canvas-ops";
import styles from "../relay.module.css";

/** One word, one long picture, and who drew each part. */
export function StitchedPicture({ chain, drawings, nameOf, slots }: {
  chain: RecapChain;
  drawings: ReadonlyMap<string, readonly Op[]>;
  nameOf: (id: string) => string;
  /** While parts are revealed one by one: how many there will be. */
  slots?: number;
}) {
  const word = chain.entries.find((entry) => entry.kind === "text");
  const drawn = chain.entries.flatMap((entry) => entry.kind === "drawing" ? [entry] : []);
  // Later parts lean on earlier ones, so show them in order as they arrive.
  const missing = drawn.findIndex((entry) => (drawings.get(entry.id)?.length ?? 0) < entry.total);
  const ready = missing < 0 ? drawn : drawn.slice(0, missing);
  const total = slots ?? drawn.length;
  return (
    <figure className={`${styles.stitched} ${slots ? styles.growing : ""}`}
      style={{ "--ratio": CANVAS_WIDTH / stitchedHeight(total) } as React.CSSProperties}>
      <figcaption>{word?.text}</figcaption>
      {total > 0 && (
        <div>
          <StitchedCanvas parts={ready.map((entry) => drawings.get(entry.id) ?? [])} slots={total} label={`Tranh ghép: ${word?.text ?? ""}`} />
          <ol>
            {Array.from({ length: total }, (_, i) => <li key={i}>{drawn[i] && nameOf(drawn[i].playerId)}</li>)}
          </ol>
        </div>
      )}
      {missing >= 0 && <p role="status">Đang tải tranh…</p>}
    </figure>
  );
}
