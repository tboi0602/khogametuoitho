"use client";

import { useEffect, useRef } from "react";
import { cue } from "../audio/game-audio";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import styles from "./entry.module.css";

const CRAYONS = ["#d9365b", "#3d6fe0", "#1f8a63", "#f08a0c", "#8e2fd0"];
const FRIENDS = ["Mèo", "Thỏ", "Gấu", "Ếch"];

/** The title sheet can be drawn on while people get ready. Nothing is kept. */
export function ScribblePad() {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const stroke = useRef(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const fit = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * devicePixelRatio);
      canvas.height = Math.round(height * devicePixelRatio);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * devicePixelRatio, y: (e.clientY - rect.top) * devicePixelRatio };
  };
  const lineTo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const from = last.current;
    const ctx = e.currentTarget.getContext("2d");
    if (!from || !ctx) return;
    cue("pencil");
    const to = at(e);
    ctx.strokeStyle = CRAYONS[stroke.current % CRAYONS.length];
    ctx.lineWidth = 6 * devicePixelRatio;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
  };

  return (
    <div className={styles.pad}>
      <div className={styles.friends} aria-hidden="true">
        {FRIENDS.map((friend) => <span key={friend}><AnimalAvatar name={friend} size={64} /></span>)}
      </div>
      <h1>Vẽ <span>Đoán Từ</span></h1>
      <p>Rủ bạn bè, cầm bút, vẽ thử vào tờ giấy này.</p>
      <canvas ref={ref} aria-hidden="true"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stroke.current++; last.current = at(e); lineTo(e); }}
        onPointerMove={lineTo}
        onPointerUp={() => { last.current = null; }}
        onPointerCancel={() => { last.current = null; }} />
    </div>
  );
}
