"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, X } from "@phosphor-icons/react";
import { ART_PALETTE, ART_SIZE, ARTWORKS, paletteIndex } from "../../logic/solo/museum/artworks";
import { playUi } from "../audio/engine";
import s from "./photo-capture.module.css";

type Props = {
  artworkId: number;
  onCaptured: () => void;
  onCancel: () => void;
};

/**
 * Step 1 of the 4-step Painting Heist:
 * Player must frame the painting squarely inside the viewfinder box AND level the camera angle
 * before pressing Shutter (`Space` / Click) to pass to Step 2 (Painting Studio)!
 */
export function PhotoCaptureModal({ artworkId, onCaptured, onCancel }: Props) {
  const art = ARTWORKS[artworkId] ?? ARTWORKS[0];
  const artCanvas = useRef<HTMLCanvasElement>(null);
  const dragging = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  // Start slightly off-center & tilted deterministically per artwork so player must genuinely align the shot!
  const [offset, setOffset] = useState(() => ({
    x: ((artworkId % 2 === 0 ? 1 : -1) * (62 + ((artworkId * 17) % 34))),
    y: ((artworkId % 3 === 0 ? -1 : 1) * (36 + ((artworkId * 13) % 24))),
  }));
  const [angle, setAngle] = useState(() => (artworkId % 2 === 0 ? -18 : 16));
  const [shake, setShake] = useState(false);
  const [flashed, setFlashed] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: "idle" | "err" | "ok" }>({
    text: "Kéo khung tranh vào giữa & chỉnh góc gần 0° rồi bấm Chụp (hoặc Space)",
    tone: "idle",
  });

  // Unlock pointer lock immediately so the player can drag & aim the camera smoothly!
  useEffect(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  // Draw crisp 16×16 reference painting onto the viewfinder canvas
  useEffect(() => {
    const canvas = artCanvas.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cell = canvas.width / ART_SIZE;
    for (let y = 0; y < ART_SIZE; y++) {
      for (let x = 0; x < ART_SIZE; x++) {
        ctx.fillStyle = ART_PALETTE[paletteIndex(art.reference[y * ART_SIZE + x])];
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }, [art.reference]);

  const posErr = Math.hypot(offset.x, offset.y);
  const angErr = Math.abs(angle);
  const fitPct = Math.max(0, Math.min(100, Math.round(100 - posErr * 0.65 - angErr * 1.9)));
  const aligned = posErr <= 22 && angErr <= 6;

  const snap = useCallback(() => {
    if (flashed) return;
    if (!aligned) {
      playUi("click");
      setShake(false);
      requestAnimationFrame(() => setShake(true));
      setStatus({
        text:
          angErr > 6 && posErr > 22
            ? "Lệch cả khung hình và góc nghiêng! Kéo tranh vào giữa và xoay về 0°."
            : angErr > 6
              ? `Góc máy đang nghiêng ${angle > 0 ? "+" : ""}${angle}° — chỉnh về gần 0°!`
              : "Tranh chưa nằm gọn trong khung xanh — kéo vào giữa rồi chụp lại!",
        tone: "err",
      });
      return;
    }
    playUi("pop");
    setFlashed(true);
    setStatus({ text: "Chụp chuẩn góc! Đang mở bảng vẽ tranh giả…", tone: "ok" });
    window.setTimeout(onCaptured, 260);
  }, [aligned, angErr, angle, flashed, onCaptured, posErr]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        onCancel();
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        snap();
      } else if (e.code === "KeyQ" || e.code === "ArrowLeft") {
        setAngle((a) => Math.max(-30, a - 2));
      } else if (e.code === "KeyE" || e.code === "ArrowRight") {
        setAngle((a) => Math.min(30, a + 2));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, snap]);

  return (
    <div
      className={s.backdrop}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label={`Chụp ảnh ${art.title}`}
    >
      <div className={s.modal}>
        <header className={s.header}>
          <div className={s.titleWrap}>
            <span className={s.stepBadge}>Bước 1/4 · Chụp mẫu</span>
            <strong>{art.title}</strong>
          </div>
          <button
            type="button"
            className={s.closeBtn}
            onClick={() => {
              playUi("click");
              onCancel();
            }}
            aria-label="Huỷ chụp ảnh"
          >
            <X weight="bold" size={18} />
          </button>
        </header>

        <div
          className={s.viewport}
          data-shake={shake}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragging.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
          }}
          onPointerMove={(e) => {
            const d = dragging.current;
            if (!d) return;
            const nx = Math.max(-145, Math.min(145, d.ox + (e.clientX - d.x)));
            const ny = Math.max(-95, Math.min(95, d.oy + (e.clientY - d.y)));
            setOffset({ x: nx, y: ny });
          }}
          onPointerUp={() => {
            dragging.current = null;
          }}
          onPointerCancel={() => {
            dragging.current = null;
          }}
        >
          <div
            className={s.artStage}
            style={{
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${angle}deg)`,
            }}
          >
            <canvas ref={artCanvas} width={160} height={160} className={s.artCanvas} />
          </div>
          <div className={s.reticle} data-ready={aligned} />
          <div className={s.crosshair} />
          {flashed && <div className={s.flash} />}
          <div className={s.hudRow}>
            <span className={s.fitChip} data-ready={aligned}>
              {aligned ? `Khớp khung ${fitPct}% · Đúng góc!` : `Độ khớp: ${fitPct}%`}
            </span>
          </div>
        </div>

        <div className={s.controls}>
          <label className={s.angleGroup}>
            <span>Góc máy</span>
            <input
              type="range"
              min={-30}
              max={30}
              step={1}
              value={angle}
              aria-label="Chỉnh góc nghiêng máy ảnh"
              onChange={(e) => setAngle(Number(e.target.value))}
            />
            <span className={s.angleVal} data-ready={angErr <= 6}>
              {angle > 0 ? `+${angle}°` : `${angle}°`}
            </span>
          </label>
          <button type="button" className={s.shutterBtn} data-ready={aligned} onClick={snap}>
            <Camera weight="fill" size={18} />
            Chụp ảnh
          </button>
        </div>

        <p className={s.feedback} data-tone={status.tone}>
          {status.text}
        </p>
      </div>
    </div>
  );
}
