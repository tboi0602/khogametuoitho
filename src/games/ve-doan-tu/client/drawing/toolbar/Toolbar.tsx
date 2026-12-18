"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  Circle,
  Eraser,
  Eyedropper,
  LineSegment,
  PaintBucket,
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
import styles from "../../layout.module.css";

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

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Công cụ vẽ">
      <div className={styles.toolGroup}>
        {TOOLS.map(({ id, label, keyHint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`${styles.toolBtn} ${tool === id ? styles.toolBtnActive : ""}`}
            aria-label={`${label} (${keyHint})`}
            aria-pressed={tool === id}
            title={`${label} (${keyHint})`}
            onClick={() => onTool(id)}
          >
            <Icon size={20} weight={tool === id ? "fill" : "bold"} aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className={styles.toolDivider} aria-hidden="true" />

      <div className={styles.sizeGroup} role="group" aria-label="Cỡ nét">
        {BRUSH_SIZES.map((s) => (
          <button
            key={s}
            type="button"
            className={`${styles.sizeBtn} ${size === s ? styles.sizeBtnActive : ""}`}
            aria-label={`Cỡ nét ${s}px`}
            aria-pressed={size === s}
            title={`Cỡ nét ${s}px ([ / ])`}
            onClick={() => onSize(s)}
          >
            <span
              className={styles.sizeDot}
              style={{
                width: Math.max(4, Math.min(22, s * 0.6 + 3)),
                height: Math.max(4, Math.min(22, s * 0.6 + 3)),
                background: tool === "eraser" ? "var(--muted)" : activeHex,
              }}
            />
          </button>
        ))}
      </div>

      <div className={styles.toolDivider} aria-hidden="true" />

      <div className={styles.toolGroup}>
        <button
          type="button"
          className={styles.toolBtn}
          disabled={!canUndo}
          aria-label="Hoàn tác (Ctrl+Z)"
          title="Hoàn tác (Ctrl+Z)"
          onClick={onUndo}
        >
          <ArrowCounterClockwise size={20} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${styles.toolBtn} ${confirmClear ? styles.toolBtnDanger : ""}`}
          aria-label={confirmClear ? "Bấm lần nữa để xoá toàn bộ bảng" : "Xoá hết bảng"}
          title={confirmClear ? "Bấm lần nữa để xác nhận xoá" : "Xoá hết bảng"}
          onClick={handleClearClick}
        >
          <Trash size={20} weight="bold" aria-hidden="true" />
          {confirmClear && <span className={styles.confirmLabel}>Xoá?</span>}
        </button>
      </div>

      <div className={styles.paletteRow} role="group" aria-label="Bảng màu">
        {PALETTE.map((hex, index) => {
          const selected = color === index || (typeof color === "string" && color.toLowerCase() === hex);
          return (
            <button
              key={hex}
              type="button"
              className={`${styles.swatch} ${selected ? styles.swatchActive : ""}`}
              style={{ background: hex }}
              aria-label={`Màu ${hex}`}
              aria-pressed={selected}
              onClick={() => {
                onColor(index);
                if (tool === "eraser" || tool === "pipette") onTool("pen");
              }}
            />
          );
        })}
        <label className={styles.customColorBtn} title="Chọn màu tuỳ ý">
          <input
            type="color"
            value={activeHex}
            aria-label="Chọn màu tuỳ ý"
            onChange={(e) => {
              onColor(e.target.value);
              if (tool === "eraser" || tool === "pipette") onTool("pen");
            }}
          />
          <span className={styles.customColorPreview} style={{ background: activeHex }} />
        </label>
      </div>
    </div>
  );
}
