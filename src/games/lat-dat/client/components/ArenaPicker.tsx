"use client";
import { useContext, useEffect, useId, useRef } from "react";
import { Bomb, BoxingGlove, Check, Palette, Train, Tree } from "@phosphor-icons/react";
import type { GameClientModule } from "@/core/game/client";
import {
  arenas,
  HEALTH_RANGE,
  ROUND_RANGE,
  healthOptions,
  isSurvival,
  soloConfig,
  winOptions,
  type ArenaId,
} from "../../logic/mode";
import { BombSettings } from "./BombSettings";
import { MuseumSettings } from "./MuseumSettings";
import { OrchardSettings } from "./OrchardSettings";
import { TrainSettings } from "./TrainSettings";
import { ARENA_VISUALS, SelectedArenaContext } from "./arena-visuals";
import { playUi } from "../audio/engine";
import { NumberRule } from "./NumberRule";
import s from "./arena-picker.module.css";

const modes = [
  { id: "survival", title: "Đấu sinh tồn", Icon: BoxingGlove },
  { id: "bomb", title: "Truyền Bom", Icon: Bomb },
  { id: "train", title: "Đua nạp than", Icon: Train },
  { id: "orchard", title: "Trộm Xoài", Icon: Tree },
  { id: "museum", title: "Trộm Tranh", Icon: Palette },
] as const;
const battlegrounds = arenas.filter((a) => isSurvival(a.id));
const bombTag = arenas.find((a) => a.id === "bomb-tag")!;
const train = arenas.find((a) => a.id === "coal-express")!;
const orchard = arenas.find((a) => a.id === "mango-orchard")!;
const museum = arenas.find((a) => a.id === "museum-heist")!;

export const ArenaPicker: NonNullable<GameClientModule<unknown>["RulesEditor"]> = ({
  value,
  readOnly,
  onChange,
  online,
}) => {
  const solo = soloConfig(value);
  const mode =
    solo.map === bombTag.id
      ? "bomb"
      : solo.map === train.id
        ? "train"
        : solo.map === orchard.id
          ? "orchard"
          : solo.map === museum.id
            ? "museum"
            : "survival";
  const reportArena = useContext(SelectedArenaContext);
  const lastBattle = useRef<ArenaId>(battlegrounds[0].id);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  useEffect(() => {
    reportArena(solo.map);
    if (isSurvival(solo.map)) lastBattle.current = solo.map;
  }, [reportArena, solo.map]);

  function select(map: ArenaId) {
    if (!readOnly && map !== solo.map) {
      playUi("pop");
      onChange({ ...solo, map });
    }
  }

  return (
    <div className={s.maps} aria-disabled={readOnly || undefined}>
      <div className={s.sectionHeader}>
        <h2 id={id}>Chọn chế độ SOLO</h2>
        <div className={s.modeTabs} role="tablist" aria-labelledby={id}>
          {modes.map(({ id: tab, title, Icon }, index) => (
            <button
              key={tab}
              ref={(el) => {
                tabs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-${tab}`}
              aria-controls={`${id}-panel`}
              aria-selected={mode === tab}
              tabIndex={mode === tab ? 0 : -1}
              disabled={readOnly}
              onClick={() =>
                select(
                  tab === "bomb"
                    ? bombTag.id
                    : tab === "train"
                      ? train.id
                      : tab === "orchard"
                        ? orchard.id
                        : tab === "museum"
                          ? museum.id
                          : lastBattle.current,
                )
              }
              onKeyDown={(event) => {
                const next = {
                  Home: 0,
                  End: modes.length - 1,
                  ArrowLeft: (index + modes.length - 1) % modes.length,
                  ArrowRight: (index + 1) % modes.length,
                }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                tabs.current[next]?.focus();
                tabs.current[next]?.click();
              }}
            >
              <Icon size={21} weight="fill" /> {title}
            </button>
          ))}
        </div>
      </div>

      <div className={s.panel} role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${mode}`}>
        {mode === "bomb" ? (
          <BombSettings online={!!online} readOnly={!!readOnly} solo={solo} onChange={onChange} />
        ) : mode === "museum" ? (
          <MuseumSettings online={!!online} readOnly={!!readOnly} solo={solo} onChange={onChange} />
        ) : mode === "orchard" ? (
          <OrchardSettings
            online={!!online}
            disabled={!!readOnly}
            value={solo.orchard}
            onChange={(orchard) => onChange({ ...solo, orchard })}
          />
        ) : mode === "train" ? (
          <TrainSettings value={solo.train} disabled={!!readOnly} onChange={(train) => onChange({ ...solo, train })} />
        ) : (
          <div className={s.arenaCards} role="group" aria-label="Đấu trường">
            {battlegrounds.map((a) => (
              <button
                type="button"
                key={a.id}
                disabled={readOnly}
                aria-pressed={a.id === solo.map}
                className={s.arenaCard}
                onClick={() => select(a.id)}
              >
                <span className={s.arenaThumb} style={{ backgroundImage: `url(${ARENA_VISUALS[a.id].image})` }}>
                  {a.id === solo.map && (
                    <i className={s.arenaCheck} aria-hidden="true">
                      <Check weight="bold" size={14} />
                    </i>
                  )}
                </span>
                <span className={s.arenaMeta}>
                  <strong>{a.name}</strong>
                  <small>{a.hint}</small>
                </span>
              </button>
            ))}
          </div>
        )}

        {mode === "survival" && (
          <div className={s.rulesGrid}>
            <NumberRule
              label="Máu đầu ván"
              unit="HP"
              options={healthOptions}
              range={HEALTH_RANGE}
              value={solo.maxHp}
              disabled={readOnly}
              onChange={(maxHp) => onChange({ ...solo, maxHp })}
            />
            <NumberRule
              label="Số ván cần thắng"
              unit="ván"
              options={winOptions}
              range={ROUND_RANGE}
              value={solo.target}
              disabled={readOnly}
              onChange={(target) => onChange({ ...solo, target })}
            />
          </div>
        )}

        <p className={s.storeTip}>
          {mode === "bomb"
            ? "Giữ chuột để nhặt · F ném đồ · Chạm người để truyền bom · Shift chạy nhanh · Bước lên ô mũi tên để bật nhảy."
            : mode === "museum"
              ? "Q ngắm / ngồi ghế / nhảy · E trộm, mở cửa WC/giam & móc chìa · Cảnh sát: Q Đèn UV, F vác/thả trộm (giữ Shift chạy nhanh)."
              : mode === "orchard"
                ? "Chạm để hái · Xoài vàng ×3 · Bấm chuột để thả từng tay · Z núp bụi · E cứu bạn · F đẩy hàng xóm"
                : mode === "train"
                  ? "Giữ chuột để nhặt, F để ném. Ném than gây choáng 2 giây, xẻng 3,5 giây. Nắm người đang choáng rồi nhấn F để quăng xuống tàu!"
                  : "Nhặt đồ gần điểm xuất phát. Nhấn F để ném vỡ tủ kính hoặc leo tới cờ đỏ để lấy đồ hiếm."}
        </p>
      </div>
    </div>
  );
};
