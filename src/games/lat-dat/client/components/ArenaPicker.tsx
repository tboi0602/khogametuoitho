import { Mountains, CraneTower, Island } from "@phosphor-icons/react";
import type { GameClientModule } from "@/core/game/client";
import { arenas, healthOptions, soloConfig, winOptions } from "../../logic/mode";
import s from "./customizer.module.css";

export const ArenaPicker: NonNullable<GameClientModule<unknown>["RulesEditor"]> = (props) => {
  const { value, readOnly, onChange } = props;
  const solo = soloConfig(value);
  return (
    <fieldset disabled={readOnly} className={s.maps}>
      <legend>Đấu trường</legend>
      <div className={s.arenaCards}>
        {arenas.map((a) => {
          const Icon = a.id === "sky-ruins" ? Mountains : a.id === "floating-construction" ? CraneTower : Island;
          return (
            <button
              type="button"
              key={a.id}
              aria-pressed={a.id === solo.map}
              onClick={() => onChange({ ...solo, map: a.id })}
            >
              <Icon weight="duotone" size={25} />
              <span>
                {a.name}
                <small>{a.hint}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div role="group" aria-label="Máu đầu ván">
        <strong>Máu đầu ván</strong>
        {healthOptions.map((maxHp) => (
          <button
            key={maxHp}
            type="button"
            aria-pressed={maxHp === solo.maxHp}
            onClick={() => onChange({ ...solo, maxHp })}
          >
            {maxHp} HP
          </button>
        ))}
      </div>
      <label className={s.goal}>
        Số ván cần thắng
        <select value={solo.target} onChange={(event) => onChange({ ...solo, target: Number(event.target.value) })}>
          {winOptions.map((n) => (
            <option value={n} key={n}>
              {n} ván
            </option>
          ))}
        </select>
      </label>
      <p className={s.storeTip}>Đến kho giữa map. Lấy đồ trên kệ rồi nhấn F ném vỡ tủ kính để mở khóa đồ hiếm.</p>
    </fieldset>
  );
};
