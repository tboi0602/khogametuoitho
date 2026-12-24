"use client";

import { useEffect, useState } from "react";
import type { Op } from "../../../logic/canvas-ops";
import { cleanText, MAX_TEXT_LEN } from "../../../logic/relay/rules";
import type { RelayView } from "../../../logic/relay/types";
import { DrawingCanvas } from "../../drawing/DrawingCanvas";
import theme from "../../theme/theme.module.css";
import styles from "../relay.module.css";

type Props = {
  phase: "write" | "guess";
  suggestions: readonly string[];
  picture: RelayView["picture"];
  ops: readonly Op[] | undefined;
  submitted: boolean;
  timeUp: boolean;
  /** The author starts drawing this word, and everyone after sees it. */
  keepsWord: boolean;
  onSubmit: (text: string) => void;
};

/** Writing the first word, or naming somebody's drawing. */
export function TextStage({ phase, suggestions, picture, ops, submitted, timeUp, keepsWord, onSubmit }: Props) {
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState(false);
  const text = cleanText(draft);
  const locked = submitted || sent || timeUp;

  // Hand in whatever was typed when the clock runs out.
  useEffect(() => {
    if (timeUp && !submitted && !sent && text) onSubmit(text);
  }, [timeUp, submitted, sent, text, onSubmit]);

  const loaded = !picture || (ops?.length ?? 0) >= picture.total;
  return (
    <section className={`${theme.paper} ${styles.textStage}`}>
      <h1>{phase === "write" ? keepsWord ? "Cả nhóm sẽ cùng vẽ từ gì?" : "Ra một từ để người khác vẽ" : "Bức tranh này là gì?"}</h1>
      {phase === "guess" && (
        <div className={styles.paper}>
          {!loaded ? <p role="status">Đang tải tranh…</p>
            : picture?.total ? <DrawingCanvas ops={ops ?? []} label="Tranh cần đoán" />
              : <p>Người trước chưa kịp vẽ. Cứ đoán bừa một từ!</p>}
        </div>
      )}
      <form className={styles.textForm} onSubmit={(e) => {
        e.preventDefault();
        if (!text || locked) return;
        setSent(true);
        onSubmit(text);
      }}>
        <input className={theme.input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_TEXT_LEN} disabled={locked}
          autoFocus autoComplete="off" enterKeyHint="send"
          aria-label={phase === "write" ? "Từ của bạn" : "Từ bạn đoán"}
          placeholder={phase === "write" ? "Ví dụ: mèo đi xe máy" : "Bạn đoán đây là…"} />
        <button type="submit" className={theme.main} disabled={locked || !text}>
          {phase === "write" ? "Chốt từ" : "Chốt đáp án"}
        </button>
      </form>
      {phase === "write" && !locked && (
        <div className={styles.suggestions}>
          <span>Bí ý tưởng?</span>
          {suggestions.map((word) => <button key={word} type="button" onClick={() => setDraft(word)}>{word}</button>)}
        </div>
      )}
      <p className={styles.status} role="status">
        {submitted ? "Đã nhận. Chờ mọi người hoàn thành…" : locked ? "Đang gửi…"
          : phase === "write" ? "Hết giờ mà để trống, bạn sẽ nhận một từ gợi ý." : ""}
      </p>
    </section>
  );
}
