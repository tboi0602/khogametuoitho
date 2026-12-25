import { startAudio } from "../audio/game-audio";
import { useEffect, type ReactNode } from "react";
import styles from "./theme.module.css";

/** Every screen of this game shares one soft sky, with its own colours and shapes. */
export function Desk({ children, className = "", busy }: { children: ReactNode; className?: string; busy?: boolean }) {
  useEffect(startAudio, []);
  return <main className={`${styles.desk} ${className}`} aria-busy={busy}>{children}</main>;
}
