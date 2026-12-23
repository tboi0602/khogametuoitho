import {
  ArrowCounterClockwise,
  Eyedropper,
  PaintBrush,
  PaintBucket,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import PaintControls from "./PaintControls";
import type { Status } from "../controls/input";
import s from "../game.module.css";

/** Paint box shared by the match HUD and the waiting lounge. */
export default function PaintPanel({
  ui,
  pose,
  saved,
  command: c,
  children,
}: {
  ui: Status;
  pose: number;
  saved: boolean;
  command: (k: string, n?: number) => void;
  children?: ReactNode;
}) {
  return (
    <aside className={s.paint}>
      <div className={s.paintHeader}>
        <strong>
          <PaintBrush /> Hộp màu
        </strong>
        <small>{saved ? "Đã lưu" : "Đang lưu…"}</small>
      </div>
      <PaintControls ui={ui} pose={pose} command={c} />
      <div className={s.paintActions}>
        <button aria-pressed={ui.picker} onClick={() => c("sample")}>
          <Eyedropper /> Hút màu · Q
        </button>
        <button onClick={() => c("fill")}>
          <PaintBucket /> Phủ toàn thân
        </button>
        <button onClick={() => c("undo")}>
          <ArrowCounterClockwise /> Hoàn tác · Z
        </button>
        <button onClick={() => c("clear")}>Xóa hết</button>
      </div>
      <div className={s.paintFooter}>
        <button onClick={() => c("paint")}>Đóng · F</button>
        {children}
      </div>
    </aside>
  );
}
