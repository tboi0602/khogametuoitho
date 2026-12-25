import type { View } from "../../logic/types";
import { CATEGORY_LABELS } from "../../logic/words/categories";
import styles from "../match/match.module.css";

/** One dash per hidden letter, with a wide gap between words. */
function Blanks({ mask }: { mask: string }) {
  return mask.split(" ").filter(Boolean).map((part, w) => (
    <span key={w} className={styles.blankWord}>
      {Array.from(part, (ch, i) => <span key={i} className={styles.blank}>{ch === "_" ? "" : ch}</span>)}
    </span>
  ));
}

/** Classic mode: the round, and the word or its blanks. */
export function WordHeadline({ view, isDrawer }: { view: View; isDrawer: boolean }) {
  const { phase, word, mask, category } = view;
  return (
    <>
      <small>Vòng {view.round}/{view.rounds}, lượt {view.turn}/{view.turns}</small>
      {phase === "picking" && <strong>{isDrawer ? "Đến lượt bạn vẽ" : "Đang chọn từ…"}</strong>}
      {(phase === "drawing" || phase === "reveal") && (
        <strong data-word={word ?? undefined} className={`${styles.tape} ${word ? "" : styles.masked}`}
          aria-label={word ? `Từ bí mật: ${word}` : "Từ đang được ẩn"}>{word ?? <Blanks mask={mask} />}</strong>
      )}
      {phase === "final" && <strong>Hết ván!</strong>}
      {category && phase !== "final" && <small>{CATEGORY_LABELS[category]}</small>}
    </>
  );
}
