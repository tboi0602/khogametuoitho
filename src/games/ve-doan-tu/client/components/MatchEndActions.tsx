"use client";

import { useState } from "react";
import styles from "../layout.module.css";

/** Host: replay or reopen the lobby. Guests follow the host, or leave. */
export function MatchEndActions({ onNextRound, onOpenLounge, onExit }: {
  onNextRound?: () => Promise<boolean>;
  onOpenLounge?: () => void;
  onExit: () => void;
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
      <div className={styles.endActions}>
        {onNextRound && (
          <button type="button" className="button primary" onClick={replay} disabled={pending}>
            {pending ? "Đang mở ván mới…" : "Chơi ván mới"}
          </button>
        )}
        {onOpenLounge && (
          <button type="button" className="button secondary" onClick={onOpenLounge} disabled={pending}>
            Quay lại sảnh
          </button>
        )}
        <button type="button" className="button secondary" onClick={onExit}>
          Rời phòng
        </button>
      </div>
      {!onNextRound && (
        <p className={styles.waitHostNote}>Chủ phòng sẽ mở ván mới hoặc đưa cả nhóm về sảnh.</p>
      )}
      {error && <p role="status">{error}</p>}
    </>
  );
}
