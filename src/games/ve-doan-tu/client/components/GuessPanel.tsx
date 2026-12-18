"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LockSimple, PaperPlaneRight } from "@phosphor-icons/react";
import type { LogItem, Phase } from "../../logic/types";
import styles from "../layout.module.css";

type Props = {
  log: readonly LogItem[];
  phase: Phase;
  isDrawer: boolean;
  hasSolved: boolean;
  onSubmitGuess: (text: string) => void;
};

export function GuessPanel({ log, phase, isDrawer, hasSolved, onSubmitGuess }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length]);

  const disabled = phase !== "drawing" || isDrawer;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSubmitGuess(trimmed);
    setText("");
  };

  return (
    <section className={styles.guessPanel} aria-label="Lịch sử đoán từ">
      <div className={styles.guessHeader}>
        <span>Lịch sử đoán</span>
        {hasSolved && phase === "drawing" && (
          <span className={styles.solverChannelTag}>
            <LockSimple size={13} weight="fill" aria-hidden="true" />
            Kênh đã đoán đúng
          </span>
        )}
      </div>

      <div ref={listRef} className={styles.guessLog} aria-live="polite">
        {log.length === 0 && (
          <p className={styles.guessEmpty}>
            Gõ đáp án của bạn vào ô bên dưới. Từ đoán đúng sẽ tự động được ẩn!
          </p>
        )}
        {log.map((item) => {
          if (item.kind === "ok") {
            return (
              <div key={item.id} className={`${styles.logRow} ${styles.logOk}`}>
                <Check size={15} weight="bold" aria-hidden="true" />
                <span>{item.text}</span>
                {item.points !== undefined && item.points > 0 && (
                  <strong className={styles.logPoints}>+{item.points}</strong>
                )}
              </div>
            );
          }
          if (item.kind === "close") {
            return (
              <div key={item.id} className={`${styles.logRow} ${styles.logClose}`}>
                <span>{item.text}</span>
              </div>
            );
          }
          if (item.kind === "hint" || item.kind === "system") {
            return (
              <div key={item.id} className={`${styles.logRow} ${styles.logSystem}`}>
                <span>{item.text}</span>
              </div>
            );
          }
          if (item.kind === "solverChat") {
            return (
              <div key={item.id} className={`${styles.logRow} ${styles.logSolver}`}>
                <LockSimple size={13} weight="fill" aria-hidden="true" />
                <strong>{item.senderName}:</strong> <span>{item.text}</span>
              </div>
            );
          }
          return (
            <div key={item.id} className={styles.logRow}>
              <strong>{item.senderName}:</strong> <span>{item.text}</span>
            </div>
          );
        })}
      </div>

      <form className={styles.guessForm} onSubmit={handleSubmit}>
        <input
          type="text"
          value={text}
          maxLength={60}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            isDrawer
              ? "Bạn đang vẽ…"
              : phase !== "drawing"
                ? "Chờ lượt vẽ bắt đầu…"
                : hasSolved
                  ? "Chat riêng với người đã đoán đúng…"
                  : "Nhập đáp án của bạn…"
          }
          aria-label="Nhập đáp án"
        />
        <button
          type="submit"
          className={styles.sendBtn}
          disabled={disabled || text.trim().length === 0}
          aria-label="Gửi đáp án"
        >
          <PaperPlaneRight size={18} weight="fill" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
