import { trainSettings, trainOptions, trainRanges, type TrainSettings as Race } from "../../logic/solo/train-settings";
import { ARENA_VISUALS } from "./arena-visuals";
import { NumberRule, formatDuration } from "./NumberRule";
import s from "./arena-picker.module.css";

type Props = { value?: Race; disabled: boolean; onChange: (next: Race) => void };

export function TrainSettings({ value, disabled, onChange }: Props) {
  const rules = value ?? trainSettings();
  return (
    <>
      <div className={s.train}>
        <span
          className={s.arenaThumb}
          style={{ backgroundImage: "url(" + ARENA_VISUALS["coal-express"].image + ")" }}
        />
        <div>
          <h3>Chuyến Tàu Than</h3>
          <p>
            Nhặt than ở toa cuối, nhảy qua hai khe rồi nạp vào lò từ toa đầu. Mỗi viên được 1 điểm. Ai nhiều điểm nhất
            khi tàu về ga sẽ thắng.
          </p>
          <div className={s.timing}>Rơi khỏi tàu hoặc vào sâu trong lò sẽ hồi sinh sau {rules.revive} giây.</div>
        </div>
      </div>
      <div className={s.rulesGrid}>
        <NumberRule
          label="Thời gian đua"
          unit="giây"
          format={formatDuration}
          value={rules.duration}
          disabled={disabled}
          options={trainOptions.duration}
          range={trainRanges.duration}
          onChange={(duration) => onChange({ ...rules, duration })}
        />
        <NumberRule
          label="Thời gian hồi sinh"
          unit="giây"
          value={rules.revive}
          disabled={disabled}
          options={trainOptions.revive}
          range={trainRanges.revive}
          onChange={(revive) => onChange({ ...rules, revive })}
        />
      </div>
    </>
  );
}
