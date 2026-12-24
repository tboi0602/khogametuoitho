import type { ReactNode } from "react";
import { Mali } from "next/font/google";
import styles from "./theme.module.css";

const hand = Mali({ subsets: ["latin", "vietnamese"], weight: ["500", "700"], variable: "--font-hand", display: "swap" });

/** Every screen of this game sits on the cutting mat, with its own colours and lettering. */
export function Desk({ children, className = "", busy }: { children: ReactNode; className?: string; busy?: boolean }) {
  return <main className={`${hand.variable} ${styles.desk} ${className}`} aria-busy={busy}>{children}</main>;
}
