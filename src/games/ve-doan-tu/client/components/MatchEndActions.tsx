"use client";

import { useState } from "react";
import theme from "../theme/theme.module.css";
import styles from "./overlays.module.css";

/** Host: replay or reopen the lobby. Guests follow the host, or leave. */
export function MatchEndActions({ onNextRound, onOpenLounge, onExit, onMat = false }: {
  onNextRound?: () => Promise<boolean>;
  onOpenLounge?: () => void;
  onExit: () => void;
  /** Not on a sheet of paper. */
  onMat?: boolean;
}) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const replay = async () => {
    if (!onNextRound || pending) return;
    setError("");
    setPending(true);
    try {
      if (!await onNextRound()) setError("Không thể bắt đầu ván mới. Kiểm tra lại số người trong phòng.");
    } catch {
      setError("Chưa thể bắt đầu ván mới. Hãy thử lại; phòng vẫn được giữ nguyên.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <div className={styles.actions}>
        {onNextRound && (
          <button type="button" className={theme.main} onClick={replay} disabled={pending}>
            {pending ? "Đang mở ván mới…" : "Chơi ván mới"}
          </button>
        )}
        {onOpenLounge && (
          <button type="button" className={theme.button} onClick={onOpenLounge} disabled={pending}>
            Quay lại sảnh
          </button>
        )}
        <button type="button" className={theme.button} onClick={onExit}>
          Rời phòng
        </button>
      </div>
      {!onNextRound && (
        <p className={`${styles.note} ${onMat ? styles.onMat : ""}`}>Chủ phòng sẽ mở ván mới hoặc đưa cả nhóm về sảnh.</p>
      )}
      {error && <p role="status" className={`${styles.note} ${onMat ? styles.onMat : ""}`}>{error}</p>}
    </>
  );
}
