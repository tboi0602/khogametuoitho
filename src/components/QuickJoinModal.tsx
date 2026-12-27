"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Hash, MagnifyingGlass, SignIn, User, X } from "@phosphor-icons/react";
import { findRoom } from "@/core/room/quick-join";
import { playUrl } from "@/core/room/play-url";
import { cleanPlayerName, readPlayerName, subscribePlayerName, writePlayerName } from "@/core/room/player-name";
import styles from "./quick-join-modal.module.css";

const emptyName = () => "";

export function QuickJoinButton() {
  const router = useRouter();
  const savedName = useSyncExternalStore(subscribePlayerName, readPlayerName, emptyName);
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const name = draftName ?? savedName;
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    const frame = requestAnimationFrame(() => {
      if (readPlayerName()) codeRef.current?.focus();
      else nameRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => () => request.current?.abort(), []);

  function close() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setError("");
    setOpen(false);
  }

  async function submit() {
    const cleanedName = writePlayerName(name);
    if (!cleanedName) {
      setError("Hãy nhập tên trước khi vào phòng.");
      nameRef.current?.focus();
      return;
    }
    if (code.length !== 4) {
      setError("Mã phòng cần đủ 4 chữ số.");
      codeRef.current?.focus();
      return;
    }
    if (request.current) return;
    const task = new AbortController();
    request.current = task;
    setBusy(true);
    setError("");
    try {
      const gameId = await findRoom(code, task.signal, cleanedName);
      if (!task.signal.aborted) {
        setOpen(false);
        router.push(playUrl(gameId, "join", "setup", code));
      }
    } catch (cause) {
      if (task.signal.aborted) return;
      request.current = null;
      setBusy(false);
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "Chưa kết nối được. Hãy thử lại.");
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => {
          setDraftName(null);
          setError("");
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <MagnifyingGlass size={20} weight="bold" aria-hidden="true" />
        <span>Tìm nhanh</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={styles.backdrop}
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="quick-join-modal-title">
              <header className={styles.header}>
                <div className={styles.heading}>
                  <MagnifyingGlass size={22} weight="bold" aria-hidden="true" />
                  <h2 id="quick-join-modal-title">Tìm phòng nhanh</h2>
                </div>
                <button type="button" className={styles.closeBtn} onClick={close} aria-label="Đóng">
                  <X size={20} weight="bold" />
                </button>
              </header>

              <form
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
              >
                <label className={styles.fieldGroup} htmlFor="modal-player-name">
                  <span>Tên của bạn</span>
                  <div className={styles.inputBox}>
                    <User size={19} weight="bold" aria-hidden="true" />
                    <input
                      ref={nameRef}
                      id="modal-player-name"
                      type="text"
                      autoComplete="nickname"
                      maxLength={24}
                      placeholder="Ví dụ: Minh"
                      value={name}
                      onChange={(event) => {
                        setDraftName(event.target.value);
                        if (error) setError("");
                      }}
                      onBlur={() => setDraftName((prev) => (prev === null ? null : cleanPlayerName(prev)))}
                    />
                  </div>
                </label>

                <label className={styles.fieldGroup} htmlFor="modal-room-code">
                  <span>Mã phòng (4 số)</span>
                  <div className={styles.inputBox}>
                    <Hash size={19} weight="bold" aria-hidden="true" />
                    <input
                      ref={codeRef}
                      id="modal-room-code"
                      className={styles.codeInput}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0 0 0 0"
                      maxLength={4}
                      pattern="[0-9]{4}"
                      value={code}
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) => {
                        const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
                        request.current?.abort();
                        request.current = null;
                        setBusy(false);
                        setError("");
                        setCode(digits);
                      }}
                    />
                  </div>
                </label>

                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}

                <div className={styles.actions}>
                  <button type="button" className="button secondary" onClick={close}>
                    Hủy
                  </button>
                  <button type="submit" className="button primary" disabled={busy || code.length !== 4}>
                    <SignIn size={20} weight="bold" />
                    {busy ? "Đang tìm…" : "Vào phòng"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
