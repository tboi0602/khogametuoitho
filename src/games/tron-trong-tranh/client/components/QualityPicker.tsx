import {
  qualityLabels,
  qualityModes,
  qualityTiers,
  type QualityMode,
  type QualityTier,
} from "../rendering/quality/tiers";
import chrome from "./game-dialog.module.css";

export function QualityPicker({
  mode,
  activeTier,
  onChange,
}: {
  mode: QualityMode;
  activeTier?: QualityTier;
  onChange: (mode: QualityMode) => void;
}) {
  return (
    <div className={chrome.quality} role="group" aria-label="Chất lượng đồ họa">
      <span>
        Đồ họa
        {mode === "auto" && activeTier
          ? ` (đang dùng: ${qualityTiers[activeTier].name})`
          : ""}
      </span>
      <div className={chrome.tools}>
        {qualityModes.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => onChange(m)}
          >
            {qualityLabels[m]}
          </button>
        ))}
      </div>
    </div>
  );
}
