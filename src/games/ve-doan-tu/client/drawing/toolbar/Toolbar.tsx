"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowCounterClockwise,
  Circle,
  Eraser,
  Eyedropper,
  LineSegment,
  PaintBucket,
  Palette,
  PencilSimple,
  SprayBottle,
  Square,
  Trash,
} from "@phosphor-icons/react";
import {
  BRUSH_SIZES,
  PALETTE,
  resolveColor,
  type BrushSize,
  type ColorRef,
  type DrawTool,
} from "../../../logic/canvas-ops";
import styles from "../board.module.css";

type Props = {
  tool: DrawTool;
  color: ColorRef;
  size: BrushSize;
  canUndo: boolean;
  onTool: (tool: DrawTool) => void;
  onColor: (color: ColorRef) => void;
  onSize: (size: BrushSize) => void;
  onUndo: () => void;
  onClear: () => void;
  /** Sits at the end of the colour strip. */
  action?: ReactNode;
};

const TOOLS: Array<{ id: DrawTool; label: string; keyHint: string; icon: typeof PencilSimple }> = [
  { id: "pen", label: "Bút vẽ", keyHint: "B", icon: PencilSimple },
  { id: "eraser", label: "Tẩy", keyHint: "E", icon: Eraser },
  { id: "fill", label: "Đổ màu", keyHint: "G", icon: PaintBucket },
  { id: "line", label: "Đường thẳng", keyHint: "L", icon: LineSegment },
  { id: "rect", label: "Hình chữ nhật", keyHint: "R", icon: Square },
  { id: "ellipse", label: "Hình elip", keyHint: "O", icon: Circle },
  { id: "spray", label: "Phun sơn", keyHint: "S", icon: SprayBottle },
  { id: "pipette", label: "Chấm màu", keyHint: "I", icon: Eyedropper },
];

export function Toolbar({
  tool,
  color,
  size,
  canUndo,
  onTool,
  onColor,
  onSize,
  onUndo,
  onClear,
  action,
}: Props) {
  const [confirmClear, setConfirmClear] = useState(false);
  const clearTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => window.clearTimeout(clearTimer.current);
  }, []);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.clearTimeout(clearTimer.current);
      clearTimer.current = window.setTimeout(() => setConfirmClear(false), 2500);
      return;
    }
    window.clearTimeout(clearTimer.current);
    setConfirmClear(false);
    onClear();
  };

  const activeHex = resolveColor(color);
  const pickColor = (next: ColorRef) => {
    onColor(next);
    if (tool === "eraser" || tool === "pipette") onTool("pen");
  };

  return (
    <>
      <div className={styles.tools} role="toolbar" aria-label="Công cụ vẽ">
        {TOOLS.map(({ id, label, keyHint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={styles.tool}
            aria-label={`${label} (${keyHint})`}
            aria-pressed={tool === id}
            title={`${label} (${keyHint})`}
            onClick={() => onTool(id)}
          >
            <Icon size={22} weight={tool === id ? "fill" : "bold"} aria-hidden="true" />
          </button>
        ))}
        <span className={styles.rule} aria-hidden="true" />
        <button type="button" className={styles.tool} disabled={!canUndo} aria-label="Hoàn tác (Ctrl+Z)" title="Hoàn tác (Ctrl+Z)" onClick={onUndo}>
          <ArrowCounterClockwise size={22} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${styles.tool} ${confirmClear ? styles.danger : ""}`}
          aria-label={confirmClear ? "Bấm lần nữa để xoá hết" : "Xoá hết"}
          title={confirmClear ? "Bấm lần nữa để xoá hết" : "Xoá hết"}
          onClick={handleClearClick}
        >
          <Trash size={22} weight="bold" aria-hidden="true" />
          {confirmClear && <span className={styles.confirm} aria-hidden="true">Bấm lần nữa để xoá hết</span>}
        </button>
      </div>

      <div className={styles.strip}>
        <div className={styles.sizes} role="group" aria-label="Cỡ nét">
          {BRUSH_SIZES.map((s) => {
            const dot = Math.max(4, Math.min(24, s * 0.6 + 3));
            return (
              <button key={s} type="button" aria-label={`Cỡ nét ${s}`} aria-pressed={size === s} title={`Cỡ nét ${s} ([ và ])`} onClick={() => onSize(s)}>
                <span style={{ width: dot, height: dot, background: tool === "eraser" ? "#fff" : activeHex }} />
              </button>
            );
          })}
        </div>
        <div className={styles.palette} role="group" aria-label="Bảng màu">
          {PALETTE.map((hex, index) => (
            <button
              key={hex}
              type="button"
              style={{ background: hex }}
              aria-label={`Màu ${hex}`}
              aria-pressed={color === index || (typeof color === "string" && color.toLowerCase() === hex)}
              onClick={() => pickColor(index)}
            />
          ))}
          <label title="Chọn màu khác" style={{ background: activeHex }}>
            <input type="color" value={activeHex} aria-label="Chọn màu khác" onChange={(e) => pickColor(e.target.value)} />
            <Palette size={24} weight="fill" aria-hidden="true" />
          </label>
        </div>
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </>
  );
}
