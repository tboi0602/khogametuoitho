"use client";
import { NumberRule, formatDuration } from "./NumberRule";
import { RuleDropdown } from "./RuleDropdown";
import { Palette, ShieldCheck, Timer, Users } from "@phosphor-icons/react";
import {
  DEFAULT_POLICE_BONUS,
  POLICE_SPEED_RANGE,
  policeSpeedOptions,
  DURATION_RANGE,
  NPC_RANGE,
  PAINTING_RANGE,
  POLICE_RANGE,
  SIMILARITY_RANGE,
  durationOptions,
  museumSizeOptions,
  npcOptions,
  paintingOptions,
  policeOptions,
  similarityOptions,
  type SoloConfig,
} from "../../logic/mode";
import { HEIST_TIME, MUSEUM_SIZE_META } from "../../logic/solo/maps/museum";
import { playUi } from "../audio/engine";
import { ARENA_VISUALS } from "./arena-visuals";
import s from "./arena-picker.module.css";

type Props = {
  online: boolean;
  readOnly: boolean;
  solo: SoloConfig;
  onChange: (next: SoloConfig) => void;
};

export function MuseumSettings({ online, readOnly, solo, onChange }: Props) {
  const heistDuration = solo.heistDuration ?? HEIST_TIME;
  const policeCount = solo.policeCount ?? 1;
  const policeSpeed = solo.policeSpeedBonus ?? DEFAULT_POLICE_BONUS;
  const paintings = solo.paintings ?? 4;
  const minSimilarity = solo.minSimilarity ?? 30;
  const museumSize = solo.museumSize ?? "medium";
  const npcCount = solo.npcCount ?? MUSEUM_SIZE_META[museumSize].visitors;

  return (
    <>
      <div className={s.train}>
        <span className={s.arenaThumb} style={{ backgroundImage: `url(${ARENA_VISUALS["museum-heist"].image})` }} />
        <div>
          <h3>Bảo Tàng Hoàng Gia</h3>
          <p>
            {online ? "Trộm và cảnh sát đối đầu trong bảo tàng hai tầng." : "Trà trộn giữa khách và né cảnh sát máy."}{" "}
            Giao đúng {paintings} món và tìm chìa cổng Nam trong tủ, bếp, phòng ăn hoặc WC. Mở cổng rồi chất đồ lên xe.
          </p>
          <div className={s.timing}>
            <span>
              <Timer size={16} weight="fill" /> {formatDuration(heistDuration)}
            </span>
            <span>
              <ShieldCheck size={16} weight="fill" /> {policeCount} Cảnh sát
            </span>
            <span>
              <Palette size={16} weight="fill" /> {paintings} món (≥{minSimilarity}%)
            </span>
            <span>
              <Users size={16} weight="fill" /> {npcCount} NPC
            </span>
          </div>
        </div>
      </div>

      <div className={s.rulesGrid}>
        <div>
          Cỡ bản đồ
          <RuleDropdown
            label="Cỡ bản đồ"
            value={museumSize}
            options={museumSizeOptions}
            disabled={readOnly}
            format={(size) => MUSEUM_SIZE_META[size].label + " (" + MUSEUM_SIZE_META[size].hint + ")"}
            onChange={(size) => {
              playUi("pop");
              const useDefault = npcCount === MUSEUM_SIZE_META[museumSize].visitors;
              onChange({
                ...solo,
                museumSize: size,
                ...(useDefault ? { npcCount: MUSEUM_SIZE_META[size].visitors } : {}),
              });
            }}
          />
        </div>
        <NumberRule
          label="Thời gian chơi"
          unit="giây"
          value={heistDuration}
          options={durationOptions}
          range={DURATION_RANGE}
          disabled={readOnly}
          format={formatDuration}
          onChange={(n) => onChange({ ...solo, heistDuration: n })}
        />
        <NumberRule
          label="Số Cảnh sát"
          unit="người"
          value={policeCount}
          options={policeOptions}
          range={POLICE_RANGE}
          disabled={readOnly}
          onChange={(n) => onChange({ ...solo, policeCount: n })}
        />
        <NumberRule
          label="Tăng tốc chạy cảnh sát"
          unit="%"
          value={policeSpeed}
          options={policeSpeedOptions}
          range={POLICE_SPEED_RANGE}
          disabled={readOnly}
          format={(n) => "+" + n + "%"}
          onChange={(n) => onChange({ ...solo, policeSpeedBonus: n })}
        />
        <NumberRule
          label="Số món cần giao"
          unit="món"
          value={paintings}
          options={paintingOptions}
          range={PAINTING_RANGE}
          disabled={readOnly}
          onChange={(n) => onChange({ ...solo, paintings: n })}
        />
        <NumberRule
          label="Độ giống tranh tối thiểu"
          unit="%"
          value={minSimilarity}
          options={similarityOptions}
          range={SIMILARITY_RANGE}
          disabled={readOnly}
          format={(n) => n + "%"}
          onChange={(n) => onChange({ ...solo, minSimilarity: n })}
        />
        <NumberRule
          label="Số NPC"
          unit="NPC"
          value={npcCount}
          options={npcOptions}
          range={NPC_RANGE}
          disabled={readOnly}
          onChange={(n) => onChange({ ...solo, npcCount: n })}
        />
      </div>
    </>
  );
}
