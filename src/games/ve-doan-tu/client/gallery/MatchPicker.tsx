import { useRef } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import type { MatchGroup } from "./records";
import styles from "./gallery.module.css";

const time = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const modes = { classic: "Vẽ đoán từ", relay: "Tam sao thất bản", stitch: "Vẽ nối tiếp" };

export function MatchPicker({ matches, selected, current, onPick }: {
  matches: MatchGroup[]; selected: MatchGroup; current?: string; onPick: (id: string) => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const label = (m: MatchGroup) => `${m.matchId === current ? "Ván này" : time.format(m.startedAt)} · ${modes[m.mode]}`;
  function close() {
    if (!menu.current) return;
    menu.current.open = false;
    menu.current.querySelector("summary")?.focus();
  }
  return (
    <details ref={menu} className={styles.matchPicker}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
      onKeyDown={e => {
        if (e.key === "Escape" && e.currentTarget.open) { e.preventDefault(); close(); }
      }}>
      <summary>Ván chơi · {label(selected)} <CaretDown weight="bold" /></summary>
      <div role="group" aria-label="Chọn ván">
        {matches.map(m => (
          <button type="button" key={m.matchId} aria-pressed={m === selected}
            onClick={() => { onPick(m.matchId); close(); }}>
            {label(m)} {m === selected && <Check weight="bold" />}
          </button>
        ))}
      </div>
    </details>
  );
}
