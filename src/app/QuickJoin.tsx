"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SignIn } from "@phosphor-icons/react";
import { findRoom } from "@/core/room/quick-join";
import { playUrl } from "@/core/room/play-url";
import styles from "./quick-join.module.css";

export default function QuickJoin() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function join(value: string) {
    if (request.current || value.length !== 4) return;
    const task = new AbortController();
    request.current = task;
    setBusy(true);
    setError("");
    try {
      const gameId = await findRoom(value, task.signal);
      if (!task.signal.aborted) router.push(playUrl(gameId, "join", "setup", value));
    } catch (cause) {
      if (task.signal.aborted) return;
      request.current = null;
      setBusy(false);
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "Chưa kết nối được. Hãy thử lại.");
    }
  }

  return (
    <form className={styles.join} onSubmit={event => { event.preventDefault(); void join(code); }}>
      <label htmlFor="quick-room">Có mã phòng? Nhập 4 số để vào ngay</label>
      <div className={styles.row}>
        <input id="quick-room" inputMode="numeric" autoComplete="off" placeholder="0 0 0 0"
          value={code} pattern="[0-9]{4}" required aria-describedby="room-feedback"
          onFocus={event => event.currentTarget.select()}
          onChange={event => {
            const digits = event.target.value.replace(/\D/g, "");
            if (digits === code) return;
            request.current?.abort();
            request.current = null;
            setBusy(false);
            setError(digits.length > 4 ? "Mã phòng chỉ gồm 4 số." : "");
            setCode(digits.length > 4 ? "" : digits);
            if (digits.length === 4) void join(digits);
          }} />
        <button type="submit" className="button primary" disabled={busy || code.length !== 4}>
          <SignIn size={21} weight="bold" />{busy ? "Đang tìm…" : "Vào phòng"}
        </button>
      </div>
      <span role="status" id="room-feedback">{error}</span>
    </form>
  );
}
