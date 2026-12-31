import {
  SEEK_SPEED_RANGE,
  FRIENDS_RANGE,
  HIDE_RANGE,
  SEEK_RANGE,
  schoolSettings,
  type SoloConfig,
} from "../../logic/mode";
import { formatDuration, NumberRule } from "./NumberRule";
import { ARENA_VISUALS } from "./arena-visuals";
import s from "./arena-picker.module.css";

type Props = { online: boolean; readOnly: boolean; solo: SoloConfig; onChange: (next: SoloConfig) => void };

export function SchoolSettings({ online, readOnly, solo, onChange }: Props) {
  const cfg = schoolSettings(solo.school);
  function update(patch: Partial<typeof cfg>) {
    if (!readOnly) onChange({ ...solo, school: { ...cfg, ...patch } });
  }
  return (
    <>
      <div className={s.train}>
        <span className={s.arenaThumb} style={{ backgroundImage: "url(" + ARENA_VISUALS["old-school"].image + ")" }} />
        <div>
          <h3>THCS Nguyễn Thái Bình</h3>
          <p>
            {online
              ? "Bốc thăm một người đi tìm. Các bạn còn lại chạy đi trốn trong sân trường, lớp học hoặc tủ gỗ. Chỉ cần một bạn trốn được đến hết giờ là đội trốn thắng."
              : "Tìm các bạn Lật Đật đang núp khắp trường trước khi hết giờ. Thử tìm trong lớp, sau bàn và cả bên trong tủ gỗ."}
          </p>
          <div className={s.timing}>
            {online ? "Đổi lượt đi tìm sau mỗi ván" : "Mỗi ván có chỗ trốn mới"} · Góc nhìn thứ ba
          </div>
        </div>
      </div>
      <div className={s.rulesGrid}>
        {online ? (
          <NumberRule
            label="Thời gian đi trốn"
            unit="giây"
            format={formatDuration}
            options={[15, 30, 45, 60]}
            range={HIDE_RANGE}
            value={cfg.hide}
            disabled={readOnly}
            onChange={(hide) => update({ hide })}
          />
        ) : (
          <NumberRule
            label="Số bạn cần tìm"
            unit="bạn"
            options={[1, 2, 3, 4, 5, 6]}
            range={FRIENDS_RANGE}
            value={cfg.friends}
            disabled={readOnly}
            onChange={(friends) => update({ friends })}
          />
        )}
        <NumberRule
          label="Thời gian đi tìm"
          unit="giây"
          format={formatDuration}
          options={[120, 180, 300, 480]}
          range={SEEK_RANGE}
          value={cfg.seek}
          disabled={readOnly}
          onChange={(seek) => update({ seek })}
        />
        <NumberRule
          label="Tốc độ người bắt"
          unit="%"
          options={[5, 10, 15, 20, 25, 30, 50]}
          range={SEEK_SPEED_RANGE}
          value={cfg.speedBonus}
          format={(value) => "Nhanh hơn " + value + "%"}
          disabled={readOnly}
          onChange={(speedBonus) => update({ speedBonus })}
        />
      </div>
    </>
  );
}
