import { gardenOptions, gardenSettings, type GardenSettings } from "../../logic/solo/orchard/settings";
import { ARENA_VISUALS } from "./arena-visuals";
import { playUi } from "../audio/engine";
import { RoundDropdown } from "./RoundDropdown";
import s from "./arena-picker.module.css";

const fields: [keyof GardenSettings, string, (n: number) => string][] = [
  ["duration", "Thời gian", (n) => Math.floor(n / 60) + " phút" + (n % 60 ? " " + (n % 60) + " giây" : "")],
  ["goal", "Mục tiêu chung", (n) => n + " điểm"],
  ["width", "Kích thước vườn", (n) => n + " × " + (n / 2 + 20) + " m"],
  ["keepers", "Phe Hàng xóm", (n) => n + " người"],
  ["dogs", "Chó giữ vườn", (n) => (n ? n + " con" : "Không có")],
  ["jail", "Mở chuồng", (n) => (n ? "Sau " + n + " giây" : "Cần bạn cứu")],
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
            {rules.dogs > 0 && " Cây rung sẽ gọi chó tới. Giữ Z trong bụi để cắt đuôi."}
            {" "}Hàng xóm chỉ canh trong rào, thắng khi hết giờ{rules.jail ? "." : " hoặc khi nhốt hết trộm."}
          </p>
          <div className={s.timing}>
            {online ? "Bốc thăm lại mỗi ván, luôn chừa ít nhất một người trộm." : "Bạn đi trộm, máy làm hàng xóm."}
          </div>
        </div>
      </div>
      <div className={s.gardenRules}>
        {fields.map(([key, label, format]) => (
          <div key={key}>
            {label}
            <RoundDropdown
              label={label}
              value={rules[key]}
              disabled={disabled}
              options={gardenOptions[key]}
              format={format}
              onChange={(n) => {
                playUi("pop");
                onChange({ ...rules, [key]: n });
              }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
