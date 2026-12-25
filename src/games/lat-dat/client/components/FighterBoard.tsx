import { Skull, Trophy, WifiSlash } from "@phosphor-icons/react";
import type { Hud } from "./SoloHud";
import s from "./fighters.module.css";

export function FighterBoard({ hud, self }: { hud: Hud; self: string }) {
  const scores = [...hud.scores].sort((a, b) => Number(b.id === self) - Number(a.id === self));
  return (
    <aside className={s.board} data-many={scores.length > 4} aria-label="Bảng đấu">
      <header>
        <strong>Ván {hud.round}</strong>
        <span className={s.wins} aria-label={`Mục tiêu ${hud.target} ván thắng`}>
          <Trophy weight="fill" />
          {hud.target}
        </span>
        <span>Hạ / Chết</span>
      </header>
      <ul>
        {scores.map((p) => (
          <li key={p.id} data-self={p.id === self} data-out={p.out}>
            <span className={s.avatar} style={{ backgroundImage: `url("${hud.avatars.get(p.id)}")` }}>
              {p.out && <Skull weight="fill" aria-label="Đã bị loại" />}
            </span>
            <div className={s.data}>
              <div className={s.line}>
                {p.away && <WifiSlash weight="bold" aria-label="Mất kết nối" />}
                <strong title={p.name}>{p.name}</strong>
                <b aria-label={`${p.kills} hạ, ${p.deaths} chết`}>
                  {p.kills}
                  <i>/</i>
                  {p.deaths}
                </b>
              </div>
              <div className={s.life}>
                <meter
                  min={0}
                  max={hud.maxHp}
                  value={p.hp}
                  aria-label={`Máu của ${p.name}`}
                  data-low={p.hp <= hud.maxHp * 0.3}
                />
                <span>{p.hp} HP</span>
                <span className={s.wins} aria-label={`Thắng ${p.wins} ván`}>
                  <Trophy weight="fill" />
                  {p.wins}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
