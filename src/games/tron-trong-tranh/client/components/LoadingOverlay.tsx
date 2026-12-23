import { qualityTiers, type QualityTier } from "../rendering/quality/tiers";
import type { LoadProgress } from "../rendering/renderer";
import s from "./loading-overlay.module.css";

type Props = {
  progress: LoadProgress;
  mapName: string;
  tier: QualityTier;
};

export function LoadingOverlay({ progress, mapName, tier }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(progress.percent)));
  return (
    <div
      className={s.backdrop}
      role="status"
      aria-live="polite"
      aria-label={`Đang tải bản đồ ${mapName} ${pct}%`}
    >
      <div className={s.card}>
        <div className={s.header}>
          <span>Trốn trong tranh · Đang tải tài nguyên</span>
          <span className={s.badge}>Đồ họa: {qualityTiers[tier].name}</span>
        </div>
        <h2 className={s.title}>{mapName}</h2>
        <div
          className={s.track}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={s.fill} style={{ width: `${pct}%` }} />
        </div>
        <div className={s.meta}>
          <span>{progress.label}</span>
          <span className={s.percent}>{pct}%</span>
        </div>
        <p className={s.note}>
          Trò chơi tạm dừng chờ nạp xong bản đồ, mô hình 3D và shader GPU để vào
          trận mượt mà. Tài nguyên được lưu vào bộ nhớ đệm trình duyệt giúp các
          lần chơi sau tải siêu nhanh.
        </p>
      </div>
    </div>
  );
}
