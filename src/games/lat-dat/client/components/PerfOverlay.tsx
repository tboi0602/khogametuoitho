"use client";
import { useEffect, useState } from "react";
import { QUALITY_LABEL, type Quality } from "../rendering/quality";
import styles from "../game.module.css";

export type FrameStats = { fps: number; calls: number; triangles: number; quality: Quality; scale?: number };

/** F3 overlay: frame rate and draw cost, polled twice a second, so players can report slowdowns. */
export default function PerfOverlay({ read }: { read: () => FrameStats | null }) {
  const [stats, setStats] = useState<FrameStats | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setStats(read()), 500);
    return () => clearInterval(timer);
  }, [read]);
  if (!stats) return null;
  return (
    <div className={styles.perf} aria-live="off">
      <div><b>{stats.fps}</b> FPS</div>
      <div>{stats.calls} draw call</div>
      <div>{(stats.triangles / 1000).toFixed(0)}k tam giác</div>
      <div>Đồ hoạ: {QUALITY_LABEL[stats.quality]}</div>
      {stats.scale !== undefined && <div>Tỷ lệ render: {Math.round(stats.scale * 100)}%</div>}
    </div>
  );
}
