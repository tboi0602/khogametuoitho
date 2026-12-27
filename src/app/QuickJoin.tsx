"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Hash, SignIn, User } from "@phosphor-icons/react";
import { findRoom } from "@/core/room/quick-join";
import { playUrl } from "@/core/room/play-url";
import { cleanPlayerName, readPlayerName, subscribePlayerName, writePlayerName } from "@/core/room/player-name";
import styles from "./quick-join.module.css";

const emptyName = () => "";

export default function QuickJoin() {
  const router = useRouter();
  const savedName = useSyncExternalStore(subscribePlayerName, readPlayerName, emptyName);
  const [draftName, setDraftName] = useState<string | null>(null);
  const name = draftName ?? savedName;
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function join(roomCode: string, rawName: string) {
    if (request.current || roomCode.length !== 4) return;
    const cleaned = writePlayerName(rawName);
    const task = new AbortController();
    request.current = task;
    setBusy(true);
    setError("");
    try {
      const gameId = await findRoom(roomCode, task.signal, cleaned || undefined);
      if (!task.signal.aborted) router.push(playUrl(gameId, "join", "setup", roomCode));
    } catch (cause) {
      if (task.signal.aborted) return;
      request.current = null;
      setBusy(false);
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "Chưa kết nối được. Hãy thử lại.");
    }
  }

  return (
    <form
      className={styles.join}
      onSubmit={(event) => {
        event.preventDefault();
        void join(code, name);
      }}
    >
      <p className={styles.hint}>Đặt tên hiển thị &amp; nhập mã 4 số để vào phòng ngay</p>
      <div className={styles.card}>
        <label className={styles.field} htmlFor="home-player-name">
          <User size={19} weight="bold" aria-hidden="true" />
          <input
            id="home-player-name"
            className={styles.nameInput}
            type="text"
            autoComplete="nickname"
            maxLength={24}
            placeholder="Tên của bạn..."
            aria-label="Tên của bạn"
            value={name}
            onChange={(event) => {
              const next = event.target.value;
              setDraftName(next);
              writePlayerName(next);
            }}
            onBlur={() => setDraftName((prev) => (prev === null ? null : cleanPlayerName(prev)))}
          />
        </label>
        <span className={styles.divider} aria-hidden="true" />
        <label className={`${styles.field} ${styles.codeField}`} htmlFor="quick-room">
          <Hash size={19} weight="bold" aria-hidden="true" />
          <input
            id="quick-room"
            className={styles.codeInput}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0 0 0 0"
            aria-label="Mã phòng 4 số"
            value={code}
            pattern="[0-9]{4}"
            maxLength={4}
            required
            aria-describedby="room-feedback"
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "");
              if (digits === code) return;
              request.current?.abort();
              request.current = null;
              setBusy(false);
              setError(digits.length > 4 ? "Mã phòng chỉ gồm 4 số." : "");
              setCode(digits.length > 4 ? "" : digits);
            }}
          />
        </label>
        <button type="submit" className={`button primary ${styles.submit}`} disabled={busy || code.length !== 4}>
          <SignIn size={20} weight="bold" />
          {busy ? "Đang tìm…" : "Vào phòng"}
        </button>
      </div>
      <span role="status" id="room-feedback" className={styles.error}>
        {error}
      </span>
    </form>
  );
}
