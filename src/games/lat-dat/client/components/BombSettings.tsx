"use client";
import { NumberRule } from "./NumberRule";
import {
  BOMB_COUNT_RANGE,
  BOMB_DURATION_RANGE,
  BOMB_SPEED_RANGE,
  BOMB_STUN_RANGE,
  bombStunOptions,
  ROUND_RANGE,
  bombSpeedOptions,
  bombCountOptions,
  bombDurationOptions,
  bombSettings,
  bombSizeOptions,
  winOptions,
  type SoloConfig,
} from "../../logic/mode";
import { BOMB_SIZE_META } from "../../logic/solo/maps/bomb-tag";
import { playUi } from "../audio/engine";
import { ARENA_VISUALS } from "./arena-visuals";
import { RuleDropdown } from "./RuleDropdown";
import s from "./arena-picker.module.css";

type Props = {
  online: boolean;
  readOnly: boolean;
  solo: SoloConfig;
  onChange: (next: SoloConfig) => void;
};

export function BombSettings({ online, readOnly, solo, onChange }: Props) {
  const cfg = bombSettings(solo.bomb);

  function update(patch: Partial<typeof cfg>) {
    if (readOnly) return;
    onChange({ ...solo, bomb: { ...cfg, ...patch } });
  }

  return (
    <>
      <div className={s.train}>
        <span
          className={`${s.arenaThumb} ${s.bombThumb}`}
          style={{ backgroundImage: `url(${ARENA_VISUALS["bomb-tag"].image})` }}
        />
        <div>
          <h3>Mỏ Đá Lộ Thiên · Truyền Bom</h3>
          <p>
            Leo lên mỏm đá, núp sau vách hoặc luồn qua hang. Chạm đối thủ để truyền bom, bạn có 0,8 giây miễn nhận lại.
            Sau mỗi đợt nổ, sân thu hẹp dần. Ai nhiều điểm nhất sau {solo.target} ván sẽ thắng.
          </p>
          <div className={s.timing}>
            {online ? "Luôn có ít nhất một người không giữ bom." : "Bạn đấu với " + cfg.count + " đối thủ máy."} Nhất +3
            · Nhì +2 · Ba +1. Đấu đôi, người về nhì được 1 điểm.
          </div>
        </div>
      </div>
      <div className={s.rulesGrid}>
        <div>
          Độ rộng mỏ
          <RuleDropdown
            label="Độ rộng mỏ"
            value={cfg.size}
            options={bombSizeOptions}
            disabled={readOnly}
            format={(size) => BOMB_SIZE_META[size].label + " (" + BOMB_SIZE_META[size].players + ")"}
            onChange={(size) => {
              playUi("pop");
              update({ size });
            }}
          />
        </div>
        <NumberRule
          label="Thời gian bom"
          unit="giây"
          value={cfg.duration}
          disabled={readOnly}
          options={bombDurationOptions}
          range={BOMB_DURATION_RANGE}
          format={(n) => (n === 0 ? "Ẩn giờ (10–22 giây)" : n + " giây")}
          onChange={(duration) => update({ duration })}
        />
        <NumberRule
          label="Số bom"
          unit="bom"
          value={cfg.count}
          disabled={readOnly}
          options={bombCountOptions}
          range={BOMB_COUNT_RANGE}
          onChange={(count) => update({ count })}
        />
        <NumberRule
          label="Số ván"
          unit="ván"
          value={solo.target}
          disabled={readOnly}
          options={winOptions}
          range={ROUND_RANGE}
          onChange={(target) => onChange({ ...solo, target })}
        />
        <NumberRule
          label="Tăng tốc khi giữ bom"
          unit="%"
          value={cfg.speedBonus}
          disabled={readOnly}
          options={bombSpeedOptions}
          range={BOMB_SPEED_RANGE}
          format={(n) => "+" + n + "%"}
          onChange={(speedBonus) => update({ speedBonus })}
        />
        <NumberRule
          label="Choáng khi bị ném trúng"
          unit="giây"
          tenths
          value={cfg.stunSeconds}
          disabled={readOnly}
          options={bombStunOptions}
          range={BOMB_STUN_RANGE}
          format={(n) => (n === 0 ? "Tắt choáng" : String(n).replace(".", ",") + " giây")}
          onChange={(stunSeconds) => update({ stunSeconds })}
        />
      </div>
    </>
  );
}
