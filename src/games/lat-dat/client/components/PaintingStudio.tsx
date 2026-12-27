"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Eraser, PaintBucket, PaintBrush, Trash, X } from "@phosphor-icons/react";
import {
  ART_PALETTE,
  ART_PIXELS,
  ART_SIZE,
  ARTWORKS,
  computeSimilarity,
  paletteIndex,
} from "../../logic/solo/museum/artworks";
import { playUi } from "../audio/engine";
import s from "./painting-studio.module.css";

const HEX = "0123456789abcdef";

function drawPreview(canvas: HTMLCanvasElement | null, pixels: string) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cell = canvas.width / ART_SIZE;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < ART_SIZE; y++) {
    for (let x = 0; x < ART_SIZE; x++) {
      ctx.fillStyle = ART_PALETTE[paletteIndex(pixels[y * ART_SIZE + x])];
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
}

function floodFill(grid: string[], startX: number, startY: number, fillChar: string) {
  const target = grid[startY * ART_SIZE + startX];
  if (target === fillChar) return grid;
  const next = [...grid];
  const stack: [number, number][] = [[startX, startY]];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    const idx = y * ART_SIZE + x;
    if (x < 0 || x >= ART_SIZE || y < 0 || y >= ART_SIZE || next[idx] !== target) continue;
    next[idx] = fillChar;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return next;
}

/**
 * Live 2D hand-drawn forgery popup opened when a Thief steals an artwork.
 * The finished 16x16 artwork is pasted straight onto the 3D museum frame for everyone to see!
 */
export function PaintingStudio({
  artworkId,
  minSimilarity = 30,
  onPaste,
  onCancel,
}: {
  artworkId: number;
  minSimilarity?: number;
  onPaste: (pixels: string) => void;
  onCancel: () => void;
}) {
  const art = ARTWORKS[artworkId] ?? ARTWORKS[0];
  const [grid, setGrid] = useState<string[]>(() => Array<string>(ART_PIXELS).fill("1"));
  const [colorIdx, setColorIdx] = useState(0);
  const [tool, setTool] = useState<"brush" | "fill" | "eraser">("brush");
  const [brushSize, setBrushSize] = useState<1 | 2>(2);
  const drawing = useRef(false);
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const drawCanvas = useRef<HTMLCanvasElement>(null);

  const encoded = useMemo(() => grid.join(""), [grid]);
  const similarity = useMemo(() => computeSimilarity(art.reference, encoded), [art.reference, encoded]);
  const canSwap = similarity >= minSimilarity;

  useEffect(() => {
    drawPreview(refCanvas.current, art.reference);
  }, [art.reference]);

  useEffect(() => {
    drawPreview(drawCanvas.current, encoded);
  }, [encoded]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  function paintAt(clientX: number, clientY: number, isClick: boolean) {
    const el = drawCanvas.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gx = Math.floor(((clientX - rect.left) / rect.width) * ART_SIZE);
    const gy = Math.floor(((clientY - rect.top) / rect.height) * ART_SIZE);
    if (gx < 0 || gx >= ART_SIZE || gy < 0 || gy >= ART_SIZE) return;
    const ch = tool === "eraser" ? "1" : HEX[colorIdx];
    if (tool === "fill") {
      if (isClick) {
        playUi("pop");
        setGrid((prev) => floodFill(prev, gx, gy, ch));
      }
      return;
    }
    setGrid((prev) => {
      let changed = false;
      const next = [...prev];
      const span = brushSize === 2 ? [0, 1] : [0];
      for (const dy of span) {
        for (const dx of span) {
          const nx = gx + dx,
            ny = gy + dy;
          if (nx >= 0 && nx < ART_SIZE && ny >= 0 && ny < ART_SIZE) {
            const idx = ny * ART_SIZE + nx;
            if (next[idx] !== ch) {
              next[idx] = ch;
              changed = true;
            }
          }
        }
      }
      return changed ? next : prev;
    });
  }

  return (
    <div
      className={s.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={`Vẽ tranh giả: ${art.title}`}
      onMouseMove={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className={s.card}>
        <header className={s.head}>
          <div>
            <small>Bước 2/4 · Vẽ đúng độ giống để gỡ tranh thật bỏ túi & gắn tranh giả!</small>
            <h2>Vẽ tranh giả: {art.title}</h2>
          </div>
          <button
            type="button"
            className={s.closeBtn}
            onClick={() => {
              playUi("click");
              onCancel();
            }}
            aria-label="Huỷ vẽ"
          >
            <X weight="bold" size={18} />
          </button>
        </header>

        <div className={s.workspace}>
          <div className={s.referenceBox}>
            <span>Tranh gốc (Mẫu)</span>
            <canvas ref={refCanvas} width={160} height={160} className={s.refCanvas} />
            <div className={s.meter}>
              <b>Độ giống: {similarity}% (Cần {minSimilarity}%)</b>
              <div className={s.meterBar}>
                <i style={{ width: `${similarity}%`, background: similarity >= 65 ? "#22c55e" : canSwap ? "#f59e0b" : "#ef4444" }} />
              </div>
              <small>
                {!canSwap
                  ? `Cần vẽ giống tối thiểu ${minSimilarity}% mới có thể gỡ & tráo tranh!`
                  : similarity >= 65
                    ? "Đạt yêu cầu · Rất giống mẫu!"
                    : "Đạt yêu cầu · Có thể tráo tranh!"}
              </small>
            </div>
          </div>

          <div className={s.editorBox}>
            <div className={s.canvasWrap}>
              <canvas
                ref={drawCanvas}
                width={256}
                height={256}
                className={s.drawCanvas}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drawing.current = true;
                  paintAt(e.clientX, e.clientY, true);
                }}
                onPointerMove={(e) => {
                  if (drawing.current) paintAt(e.clientX, e.clientY, false);
                }}
                onPointerUp={() => {
                  drawing.current = false;
                }}
                onPointerCancel={() => {
                  drawing.current = false;
                }}
              />
            </div>

            <div className={s.toolbar}>
              <button
                type="button"
                aria-pressed={tool === "brush" && brushSize === 1}
                onClick={() => {
                  playUi("click");
                  setTool("brush");
                  setBrushSize(1);
                }}
              >
                <PaintBrush weight="fill" size={16} /> Nhỏ
              </button>
              <button
                type="button"
                aria-pressed={tool === "brush" && brushSize === 2}
                onClick={() => {
                  playUi("click");
                  setTool("brush");
                  setBrushSize(2);
                }}
              >
                <PaintBrush weight="fill" size={18} /> To
              </button>
              <button
                type="button"
                aria-pressed={tool === "fill"}
                onClick={() => {
                  playUi("click");
                  setTool("fill");
                }}
              >
                <PaintBucket weight="fill" size={17} /> Tô nền
              </button>
              <button
                type="button"
                aria-pressed={tool === "eraser"}
                onClick={() => {
                  playUi("click");
                  setTool("eraser");
                }}
              >
                <Eraser weight="fill" size={17} /> Tẩy
              </button>
              <button
                type="button"
                onClick={() => {
                  playUi("click");
                  setGrid(Array<string>(ART_PIXELS).fill("1"));
                }}
              >
                <Trash weight="bold" size={16} /> Xoá
              </button>
            </div>

            <div className={s.palette} role="group" aria-label="Bảng màu vẽ">
              {ART_PALETTE.map((hex, i) => (
                <button
                  key={hex}
                  type="button"
                  style={{ background: hex }}
                  aria-label={`Màu ${i + 1}`}
                  aria-pressed={tool !== "eraser" && colorIdx === i}
                  onClick={() => {
                    playUi("pop");
                    setColorIdx(i);
                    if (tool === "eraser") setTool("brush");
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <footer className={s.footer}>
          <button
            type="button"
            className={s.cancelBtn}
            onClick={() => {
              playUi("click");
              onCancel();
            }}
          >
            Huỷ (Esc)
          </button>
          <button
            type="button"
            className={s.pasteBtn}
            disabled={!canSwap}
            onClick={() => {
              if (!canSwap) return;
              playUi("pop");
              onPaste(encoded);
            }}
          >
            <Check weight="bold" size={19} />
            {canSwap ? "Gỡ & tráo tranh" : `Cần giống ≥ ${minSimilarity}%`}
          </button>
        </footer>
      </div>
    </div>
  );
}
