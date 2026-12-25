"use client";

import { useState } from "react";
import styles from "./account.module.css";

/** Shown once: without email, this code is the only way back after a forgotten password. */
export function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`Mã khôi phục Kho game lỏ: ${code}\n`], { type: "text/plain" }));
    link.download = "ma-khoi-phuc-kho-game.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <>
      <h1 className={styles.title}>Lưu mã khôi phục</h1>
      <p>Quên mật khẩu thì dùng mã này để đặt lại. Mã chỉ hiện một lần và dùng được một lần.</p>
      <p className={styles.code}>{code}</p>
      <div className="button-row">
        <button type="button" className="button secondary"
          onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))}>{copied ? "Đã chép" : "Chép mã"}</button>
        <button type="button" className="button secondary" onClick={download}>Tải về</button>
        <button type="button" className="button primary" onClick={onDone}>Mình đã lưu</button>
      </div>
    </>
  );
}
