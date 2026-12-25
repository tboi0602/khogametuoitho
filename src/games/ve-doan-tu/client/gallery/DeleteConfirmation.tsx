import { useEffect, useRef, useState } from "react";
import { deleteDrawings } from "@/core/account/drawings";
import type { DrawingRecord } from "./records";
import styles from "./gallery.module.css";

export function DeleteConfirmation({ target, account, onClose }: {
  target: DrawingRecord | "all"; account?: string; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  async function confirm() {
    setBusy(true);
    try {
      await deleteDrawings(account, target === "all" ? null : target.id);
      onClose();
    } catch (cause) {
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "Chưa xóa được tranh. Hãy thử lại.");
    }
  }
  return (
    <dialog ref={ref} className={`${styles.dialog} ${styles.confirm}`} aria-labelledby="delete-title"
      onCancel={e => { if (busy) e.preventDefault(); }} onClose={onClose}>
      <h3 id="delete-title">{target === "all" ? "Xóa tất cả tranh của mọi ván?" : `Xóa tranh “${target.word}”?`}</h3>
      <p>Tranh sẽ bị xóa vĩnh viễn khỏi trình duyệt này{account && ` và tài khoản @${account}`}.
        {account && target === "all" && " Bao gồm cả tranh chưa tải về."}</p>
      {error && <p role="alert">{error}</p>}
      <div className={styles.tabs}>
        <button type="button" disabled={busy} onClick={onClose}>Hủy</button>
        <button type="button" disabled={busy} className={styles.danger} onClick={() => void confirm()}>
          {busy ? "Đang xóa…" : target === "all" ? "Xóa tất cả" : "Xóa tranh"}
        </button>
      </div>
    </dialog>
  );
}
