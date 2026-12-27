import { gardenOptions, gardenRanges, gardenSettings, type GardenSettings } from "../../logic/solo/orchard/settings";
import { ARENA_VISUALS } from "./arena-visuals";
import { NumberRule, formatDuration } from "./NumberRule";
import s from "./arena-picker.module.css";

const fields: [keyof GardenSettings, string, string, ((n: number) => string)?][] = [
  ["duration", "Thời gian", "giây", formatDuration],
  ["goal", "Mục tiêu chung", "điểm"],
  ["width", "Kích thước vườn", "m", (n) => n + " × " + (n / 2 + 20) + " m"],
  ["keepers", "Phe Hàng xóm", "người"],
  ["dogs", "Chó giữ vườn", "con", (n) => (n ? n + " con" : "Không có")],
  ["jail", "Mở chuồng", "giây", (n) => (n ? "Sau " + n + " giây" : "Cần bạn cứu")],
];

type Props = {
  online: boolean;
  disabled: boolean;
  value?: GardenSettings;
  onChange: (rules: GardenSettings) => void;
};

export function OrchardSettings({ online, disabled, value, onChange }: Props) {
  const rules = value ?? gardenSettings();
  return (
    <>
      <div className={s.train}>
        <span
          className={s.arenaThumb}
          style={{ backgroundImage: "url(" + ARENA_VISUALS["mango-orchard"].image + ")" }}
        />
        <div>
          <h3>Vườn Xoài Miền Tây</h3>
          <p>
            Lẻn ra sau nhà hái xoài, mang về xuồng đủ {rules.goal} điểm để thắng. Xoài vàng ở cuối vườn.
            {rules.dogs > 0 && " Cây rung sẽ gọi chó tới. Giữ Z trong bụi để cắt đuôi."} Hàng xóm chỉ canh trong rào,
            thắng khi hết giờ{rules.jail ? "." : " hoặc khi nhốt hết trộm."}
          </p>
          <div className={s.timing}>
            {online ? "Bốc thăm lại mỗi ván, luôn chừa ít nhất một người trộm." : "Bạn đi trộm, máy làm hàng xóm."}
          </div>
        </div>
      </div>
      <div className={s.rulesGrid}>
        {fields.map(([key, label, unit, format]) => (
          <NumberRule
            key={key}
            label={label}
            unit={unit}
            value={rules[key]}
            disabled={disabled}
            options={gardenOptions[key]}
            range={gardenRanges[key]}
            format={format}
            onChange={(n) => onChange({ ...rules, [key]: n })}
          />
        ))}
      </div>
    </>
  );
}
