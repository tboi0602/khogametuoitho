import { ShieldSlash, Trophy } from "@phosphor-icons/react";
import type { View } from "../../logic/rules";
import { wonRound } from "../outcome";
import styles from "./rematch.module.css";

export function Rematch({ view, local }: { view: View; local: boolean }) {
  if (!view.winner) return null;
  const { count, total, voted } = view.rematch;
  const won = wonRound(view);
  const Icon = won ? Trophy : ShieldSlash;
  const reason =
    view.winner === "herd"
      ? "Đàn hươu đã hạ hết thợ săn"
      : view.remaining
        ? "Thợ săn đã sống sót qua đêm"
        : !view.hunter && view.food <= 0
          ? "Bạn đã bị đói chết"
          : view.starved
            ? "Hươu giả đã bị đói chết"
            : "Thợ săn đã tìm ra hết hươu giả";
  return (
    <section className={styles.banner} data-won={won} aria-label="Kết quả ván">
      <div role="status">
        <strong>
          <Icon size={30} weight="fill" aria-hidden="true" />
          {won ? "Bạn thắng!" : "Bạn thua!"}
        </strong>
        {reason}
      </div>
      <small aria-live="polite">
        {voted ? "Đã đồng ý" : "Chơi lại · Enter"}
        {!local &&
          (total < 2 ? " · Chờ đủ 2 người" : " · " + count + "/" + total)}
      </small>
    </section>
  );
}
