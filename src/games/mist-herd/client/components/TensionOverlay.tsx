import { memo, type CSSProperties } from "react";
import type { View } from "../../logic/rules";
import { computeTension } from "../tension";
import styles from "./skills.module.css";

// GPU-composited edge vignette (opacity/transform only). Returns null when calm (0 GPU layers).
export const TensionOverlay = memo(function TensionOverlay({
  v,
}: {
  v: View;
}) {
  const { danger, starving, beatSeconds } = computeTension(v);
  if (danger <= 0.02 && starving <= 0.02) return null;

  const vars = {
    "--danger": danger.toFixed(2),
    "--starve": starving.toFixed(2),
    "--beat-ms": `${Math.round(beatSeconds * 1000)}ms`,
  } as CSSProperties;

  return (
    <div
      className={styles.tensionWrap}
      style={vars}
      aria-hidden="true"
      data-tension={danger > 0.02 ? "danger" : "starving"}
    >
      {danger > 0.02 && <div className={styles.dangerRing} />}
      {starving > 0.02 && (
        <>
          <div className={styles.hungerRing} />
          <div className={styles.hungerHint}>
            Sắp hết độ no · Tìm bụi quả đỏ!
          </div>
        </>
      )}
    </div>
  );
});
