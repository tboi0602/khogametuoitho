"use client";
import { Microphone, MicrophoneSlash, SpeakerHigh } from "@phosphor-icons/react";
import type { MicState } from "./use-permissions";
import styles from "../game.module.css";

/** Asks for the microphone and sound before the game starts. Hides once both are allowed. */
export function PermissionBar({ mic, sound, allow }: { mic: MicState; sound: boolean; allow: () => void }) {
  if (mic === "checking" || (mic === "allowed" && sound)) return null;
  const text = mic === "blocked"
    ? "Trình duyệt đang chặn micro. Bấm biểu tượng ổ khoá cạnh địa chỉ trang, cho phép Micro, rồi bấm nút bên cạnh."
    : mic === "missing" ? "Trình duyệt này không cho dùng micro, bạn vẫn xem được nhưng không thu giọng được."
    : mic === "ask" ? "Cho phép micro ngay bây giờ để lát nữa thu giọng không bị hỏi giữa chừng."
    : "Bấm một lần để bật âm thanh, lúc xem thành phẩm sẽ phát được ngay.";
  return <div className={styles.permission} role="status" data-blocked={mic === "blocked" || mic === "missing" || undefined}>
    {mic === "allowed" ? <SpeakerHigh size={22} weight="fill" /> : mic === "blocked" || mic === "missing" ? <MicrophoneSlash size={22} weight="fill" /> : <Microphone size={22} weight="fill" />}
    <p>{text}</p>
    {mic !== "missing" && <button className={styles.primary} onClick={allow}>
      {mic === "allowed" ? "Bật âm thanh" : mic === "blocked" ? "Thử lại" : "Cho phép micro và âm thanh"}
    </button>}
  </div>;
}
