"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { UserCircle } from "@phosphor-icons/react";
import { api } from "@/core/account/api";
import { avatarUrl, squareAvatar } from "@/core/account/avatar";
import { displayName, NAME_MAX, STORAGE_QUOTA_BYTES, type Profile } from "@/core/account/contracts";
import { profileChanged, signOut, syncNow } from "@/core/account/session";
import styles from "./account.module.css";

const megabytes = (bytes: number) => (bytes / 1_000_000).toFixed(1);

export function ProfilePanel({ profile }: { profile: Profile }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [canDrop, setCanDrop] = useState(false);
  const [stored, setStored] = useState<{ count: number; used: number } | null>(null);

  useEffect(() => {
    let alive = true;
    void syncNow().then(async (result) => {
      const answer = await api<{ drawings: unknown[]; used: number }>("drawings");
      if (!alive) return;
      if (answer.ok) setStored({ count: answer.data.drawings.length, used: answer.data.used });
      if (result === "failed") setStatus("Còn dữ liệu chưa lưu được lên tài khoản, sẽ tự thử lại.");
      if (result === "full") setStatus("Có tranh quá lớn hoặc kho đã đầy nên chỉ nằm trên trình duyệt này.");
    });
    return () => { alive = false; };
  }, [profile.username]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    const answer = await api<{ profile: Profile }>("profile", { method: "PUT", json: fields });
    setBusy(false);
    if (answer.ok) profileChanged(answer.data.profile);
    setStatus(answer.ok ? "Đã lưu." : answer.message);
  };

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setStatus("Đang tải ảnh…");
    const picture = await squareAvatar(file).catch(() => null);
    const answer = picture ? await api<{ profile: Profile }>("avatar", { method: "PUT", body: picture }) : null;
    setBusy(false);
    if (answer?.ok) profileChanged(answer.data.profile);
    setStatus(!answer ? "Không đọc được ảnh này." : answer.ok ? "Đã đổi ảnh." : answer.message);
  };

  const leave = async (dropUnsaved: boolean) => {
    setBusy(true);
    setStatus("Đang lưu lần cuối…");
    const result = await signOut({ dropUnsaved });
    setBusy(false);
    setStatus(result.ok ? "" : result.message);
    setCanDrop(!result.ok && !!result.canDrop);
  };

  return (
    <>
      <h1 className={styles.title}>{displayName(profile)}</h1>
      <p className={styles.note}>@{profile.username}</p>
      <div className={styles.avatarRow}>
        {profile.avatar
          // A private, already-resized picture from the Worker; next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className={styles.avatar} src={avatarUrl(profile.avatar)} alt="Ảnh đại diện" />
          : <UserCircle className={styles.avatar} aria-hidden="true" />}
        <label className={`button secondary ${styles.pick}`}>Đổi ảnh
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} disabled={busy} /></label>
      </div>
      <form key={profile.username} onSubmit={save}>
        <label className="field"><span>Tên</span>
          <input name="name" required maxLength={NAME_MAX} defaultValue={profile.name} autoComplete="name" /></label>
        <label className="field"><span>Biệt danh (hiện khi chơi)</span>
          <input name="nickname" maxLength={NAME_MAX} defaultValue={profile.nickname} autoComplete="nickname" /></label>
        <button type="submit" className="button primary full" disabled={busy}>Lưu thay đổi</button>
      </form>
      {status && <p role="status" className={styles.note}>{status}</p>}
      {stored && <p className={styles.note}>{stored.count} tranh đã lưu · {megabytes(stored.used)} / {megabytes(STORAGE_QUOTA_BYTES)} MB</p>}
      <button type="button" className="text-button" onClick={() => void leave(canDrop)} disabled={busy}>
        {canDrop ? "Vẫn đăng xuất" : "Đăng xuất và dọn trình duyệt này"}
      </button>
    </>
  );
}
