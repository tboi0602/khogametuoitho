"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LockSimple, PaperPlaneRight } from "@phosphor-icons/react";
import type { LogItem, Phase } from "../../logic/types";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import styles from "./side.module.css";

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
    <section className={styles.guessPanel} aria-label="Đoán từ">
      <h2 className={styles.head}>Đoán chữ</h2>
      {hasSolved && phase === "drawing" && (
        <p className={styles.solvedNote}>
          <LockSimple size={15} weight="fill" aria-hidden="true" /> Bạn đã đoán đúng. Chỉ người đã đoán đúng đọc được tin của bạn.
        </p>
      )}

      <div ref={listRef} className={styles.guessLog} aria-live="polite">
        {log.length === 0 && (
          <p className={styles.guessEmpty}>
            Gõ đáp án vào ô bên dưới, không cần dấu. Ai đoán đúng thì từ sẽ được giấu đi.
          </p>
        )}
        {log.map((item) => {
          if (item.kind === "ok") {
            return (
              <div key={item.id} className={`${styles.logRow} ${styles.logOk}`}>
                <span className={styles.medal}><Check size={18} weight="bold" aria-hidden="true" /></span>
                <span className={styles.okText}>
                  {item.text}
                  {item.points !== undefined && item.points > 0 && (
                    <span className={styles.logPoints}>+{item.points} điểm</span>
                  )}
                </span>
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
              <div key={item.id} className={`${styles.logRow} ${styles.say} ${styles.logSolver}`}>
                <AnimalAvatar name={item.senderName ?? "?"} size={34} />
                <div className={styles.bubble}>
                  <b><LockSimple size={12} weight="fill" aria-hidden="true" />{item.senderName}</b>
                  <span>{item.text}</span>
                </div>
              </div>
            );
          }
          return (
            <div key={item.id} className={`${styles.logRow} ${styles.say}`}>
              <AnimalAvatar name={item.senderName ?? "?"} size={34} />
              <div className={styles.bubble}>
                <b>{item.senderName}</b>
                <span>{item.text}</span>
              </div>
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
              : phase === "final"
                ? "Hết ván"
              : phase !== "drawing"
                ? "Chờ người vẽ chọn từ…"
                : hasSolved
                  ? "Nhắn người đã đoán đúng…"
                  : "Đây là…"
          }
          aria-label="Nhập đáp án"
        />
        <button
          type="submit"
          className={styles.sendBtn}
          disabled={disabled || text.trim().length === 0}
          aria-label="Gửi đáp án"
        >
          <PaperPlaneRight size={22} weight="fill" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
