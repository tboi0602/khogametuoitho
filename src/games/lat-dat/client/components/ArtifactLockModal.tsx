"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ARTWORKS } from "../../logic/solo/museum/artworks";
import s from "./artifact-lock.module.css";

type StageSpec = {
  label: string;
  speed: number; // deg / sec
  zoneSpan: number; // width of green safe arc in degrees
  dir: 1 | -1;
};

const STAGES: readonly StageSpec[] = [
  { label: "1 · Tia Laser", speed: 165, zoneSpan: 56, dir: 1 },
  { label: "2 · Đối Trọng", speed: 235, zoneSpan: 42, dir: -1 },
  { label: "3 · Chốt Kính", speed: 300, zoneSpan: 32, dir: 1 },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const large = endDeg - startDeg <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} 0 ${end.x} ${end.y}`;
}

function angleInZone(angle: number, center: number, span: number) {
  let diff = ((angle - center + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return Math.abs(diff) <= span / 2;
}

/**
 * Interactive 3-Ring Laser & Counterweight Security Lock Minigame for 3D Museum Artifacts!
 * Players must time 3 increasingly fast security rings accurately; missing triggers a live Police room alarm!
 */
export function ArtifactLockModal({
  artworkId,
  onUnlocked,
  onTrip,
  onCancel,
}: {
  artworkId: number;
  onUnlocked: () => void;
  onTrip: () => void;
  onCancel: () => void;
}) {
  const spec = ARTWORKS[artworkId];
  const [stageIdx, setStageIdx] = useState(0);
  const [angle, setAngle] = useState(0);
  const [zoneCenter, setZoneCenter] = useState(() => 90 + Math.floor(Math.random() * 180));
  const [feedback, setFeedback] = useState<{ text: string; tone: "idle" | "ok" | "warn" }>({
    text: "Nhấn SPACE hoặc bấm nút khi kim đi vào vùng xanh!",
    tone: "idle",
  });
  const [tripped, setTripped] = useState(false);

  const stageRef = useRef(stageIdx);
  const angleRef = useRef(angle);
  const zoneRef = useRef(zoneCenter);
  const doneRef = useRef(false);

  useEffect(() => {
    stageRef.current = stageIdx;
  }, [stageIdx]);
  useEffect(() => {
    zoneRef.current = zoneCenter;
  }, [zoneCenter]);

  // Smooth 60fps needle sweep animation
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = STAGES[stageRef.current] ?? STAGES[0];
      const next = (angleRef.current + st.dir * st.speed * dt + 360) % 360;
      angleRef.current = next;
      setAngle(next);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const attemptCut = useCallback(() => {
    if (doneRef.current) return;
    const curStage = stageRef.current;
    const st = STAGES[curStage];
    const hit = angleInZone(angleRef.current, zoneRef.current, st.zoneSpan);
    if (hit) {
      if (curStage + 1 >= STAGES.length) {
        doneRef.current = true;
        setFeedback({ text: "Đã vô hiệu hoá toàn bộ khoá bảo vệ!", tone: "ok" });
        onUnlocked();
      } else {
        const nextStage = curStage + 1;
        setStageIdx(nextStage);
        setZoneCenter((zoneRef.current + 115 + Math.floor(Math.random() * 130)) % 360);
        setFeedback({ text: `Mở xong vòng ${curStage + 1}/3! Cẩn thận vòng tiếp nhanh hơn…`, tone: "ok" });
      }
    } else {
      // Missed! Trigger live Police sensor alarm in this room & shift zone!
      setTripped(true);
      window.setTimeout(() => setTripped(false), 380);
      setZoneCenter((zoneRef.current + 95 + Math.floor(Math.random() * 140)) % 360);
      setFeedback({ text: "CHẠM CẢM BIẾN! Cảnh sát đã nhận báo động phòng này!", tone: "warn" });
      onTrip();
    }
  }, [onTrip, onUnlocked]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      if (ev.code === "Escape") {
        ev.preventDefault();
        onCancel();
      } else if (ev.code === "Space" || ev.code === "Enter" || ev.code === "KeyE") {
        ev.preventDefault();
        attemptCut();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attemptCut, onCancel]);

  const stage = STAGES[stageIdx] ?? STAGES[0];
  const zoneStart = zoneCenter - stage.zoneSpan / 2;
  const zoneEnd = zoneCenter + stage.zoneSpan / 2;
  const tip = polarToCartesian(112, 112, 86, angle);
  const inner = polarToCartesian(112, 112, 60, angle);
  const inZoneNow = angleInZone(angle, zoneCenter, stage.zoneSpan);

  return (
    <div className={s.backdrop} role="dialog" aria-modal="true" aria-label="Phá khoá tủ kính cổ vật">
      <div className={s.card} data-tripped={tripped}>
        <div className={s.head}>
          <div className={s.titleWrap}>
            <span className={s.eyebrow}>KHOÁ LASER BẢO VỆ CỔ VẬT</span>
            <h3 className={s.title}>{spec?.title ?? "Cổ vật bảo tàng"}</h3>
          </div>
          <button type="button" className={s.closeBtn} onClick={onCancel} aria-label="Huỷ phá khoá">
            ✕
          </button>
        </div>

        <div className={s.steps}>
          {STAGES.map((item, idx) => (
            <span
              key={item.label}
              className={s.stepPill}
              data-state={idx < stageIdx ? "done" : idx === stageIdx ? "active" : "idle"}
            >
              {idx < stageIdx ? "✓ " : ""}
              {item.label}
            </span>
          ))}
        </div>

        <div className={s.dialWrap}>
          <svg className={s.dialSvg} viewBox="0 0 224 224" aria-hidden="true">
            <circle cx="112" cy="112" r="82" fill="none" stroke="rgba(239,68,68,0.28)" strokeWidth="18" />
            <path
              d={describeArc(112, 112, 82, zoneStart, zoneEnd)}
              fill="none"
              stroke={inZoneNow ? "#4ade80" : "#22c55e"}
              strokeWidth="20"
              strokeLinecap="round"
            />
            <circle cx="112" cy="112" r="60" fill="rgba(15,23,42,0.82)" stroke="rgba(148,163,184,0.25)" strokeWidth="2" />
            <line
              x1={inner.x}
              y1={inner.y}
              x2={tip.x}
              y2={tip.y}
              stroke={inZoneNow ? "#fde047" : "#f8fafc"}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx={tip.x} cy={tip.y} r="6.5" fill={inZoneNow ? "#fde047" : "#f8fafc"} />
          </svg>
          <div className={s.dialCenter}>
            <strong>
              {stageIdx + 1}/{STAGES.length}
            </strong>
            <span>Vòng khoá</span>
          </div>
        </div>

        <div className={s.feedback} data-tone={feedback.tone}>
          {feedback.text}
        </div>

        <button type="button" className={s.actionBtn} onClick={attemptCut}>
          CẮT KHOÁ LASER · [SPACE]
        </button>
      </div>
    </div>
  );
}
