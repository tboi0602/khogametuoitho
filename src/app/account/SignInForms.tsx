"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/core/account/api";
import { NAME_MAX, PASSWORD_MAX, PASSWORD_MIN, type Profile } from "@/core/account/contracts";
import styles from "./account.module.css";

type Mode = "login" | "register" | "recover";
const TITLES: Record<Mode, string> = { login: "Đăng nhập", register: "Tạo tài khoản", recover: "Quên mật khẩu" };

export function SignInForms({ onSignedIn }: { onSignedIn: (profile: Profile, recoveryCode?: string) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (mode !== "login" && fields.password !== fields.repeat) {
      setError("Hai ô mật khẩu chưa giống nhau.");
      return;
    }
    delete fields.repeat;
    setBusy(true);
    setError("");
    const answer = await api<{ profile: Profile; recoveryCode?: string }>(mode, { method: "POST", json: fields });
    setBusy(false);
    if (answer.ok) onSignedIn(answer.data.profile, answer.data.recoveryCode);
    else setError(answer.message);
  };

  return (
    <>
      <h1 className={styles.title}>{TITLES[mode]}</h1>
      <form key={mode} onSubmit={submit}>
        <label className="field"><span>Tên đăng nhập</span>
          {/* Signing in takes any text: the admin's name follows no rules. The server checks the rest. */}
          <input name="username" required {...(mode === "login" ? {} : { minLength: 3, maxLength: 20, pattern: "[A-Za-z0-9_]+", placeholder: "chữ không dấu, số hoặc _" })} autoComplete="username" autoCapitalize="none" /></label>
        {mode === "register" && <>
          <label className="field"><span>Tên</span>
            <input name="name" required maxLength={NAME_MAX} autoComplete="name" /></label>
          <label className="field"><span>Biệt danh (hiện khi chơi, có thể bỏ trống)</span>
            <input name="nickname" maxLength={NAME_MAX} autoComplete="nickname" /></label>
        </>}
        {mode === "recover" && <label className="field"><span>Mã khôi phục</span>
          <input name="recoveryCode" required maxLength={40} autoComplete="off" autoCapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX" /></label>}
        <label className="field"><span>{mode === "recover" ? "Mật khẩu mới" : "Mật khẩu"}</span>
          <input name="password" type="password" required minLength={mode === "login" ? undefined : PASSWORD_MIN} maxLength={mode === "login" ? undefined : PASSWORD_MAX} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {mode !== "login" && <label className="field"><span>Nhập lại mật khẩu</span>
          <input name="repeat" type="password" required maxLength={PASSWORD_MAX} autoComplete="new-password" /></label>}
        {error && <p role="alert" className="inline-error">{error}</p>}
        <button type="submit" className="button primary full" disabled={busy}>{busy ? "Đang gửi…" : TITLES[mode]}</button>
      </form>
      <div className={styles.links}>
        {(Object.keys(TITLES) as Mode[]).filter((other) => other !== mode).map((other) => (
          <button key={other} type="button" className="text-button" onClick={() => { setMode(other); setError(""); }}>{TITLES[other]}</button>
        ))}
      </div>
      <p className={styles.note}>Không cần tài khoản để chơi. Đăng nhập để giữ tên, ảnh, tiến độ và dữ liệu của bạn</p>
    </>
  );
}
