import { Fire, Skull, Trophy, WifiSlash } from "@phosphor-icons/react";
import type { Hud } from "./SoloHud";
import s from "./fighters.module.css";

export function FighterBoard({ hud, self }: { hud: Hud; self: string }) {
  const scores = [...hud.scores].sort((a, b) =>
    Number(b.id === self) - Number(a.id === self) || (b.coal ?? 0) - (a.coal ?? 0),
  );
  const Icon = hud.train ? Fire : Trophy;
  return (
    <aside data-fighter-board data-train={hud.train} className={s.board} data-many={scores.length > 4} aria-label="Bảng đấu">
      <header>
        <strong>{hud.train ? "Điểm" : "Ván " + hud.round}</strong>
        <span className={s.wins} aria-label={hud.train ? "Điểm nạp than" : `Mục tiêu ${hud.target} ván thắng`}>
          <Icon weight="fill" />
          {hud.train ? "Than" : hud.target}
        </span>
        <span>Hạ / Chết</span>
      </header>
      <ul>
        {scores.map((p) => (
          <li key={p.id} data-self={p.id === self} data-out={p.out}>
            <span className={s.avatar} style={{ backgroundImage: `url("${hud.avatars.get(p.id)}")` }}>
              {p.respawn ? <b aria-label={`Hồi sinh sau ${p.respawn} giây`}>{p.respawn}</b> : p.out && <Skull weight="fill" aria-label="Đã bị loại" />}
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
                {!hud.train && <>
                  <meter
                    min={0}
                    max={hud.maxHp}
                    value={p.hp}
                    aria-label={`Máu của ${p.name}`}
                    data-low={p.hp <= hud.maxHp * 0.3}
                  />
                  <span>{p.hp} HP</span>
                </>}
                <span className={s.wins} aria-label={hud.train ? `Đã nạp ${p.coal} viên than` : `Thắng ${p.wins} ván`}>
                  <Icon weight="fill" />
                  {p.coal ?? p.wins}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
