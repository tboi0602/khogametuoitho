import { Bomb, Fire, Skull, Trophy, WifiSlash } from "@phosphor-icons/react";
import type { Hud } from "./SoloHud";
import { OrchardBoard } from "./OrchardBoard";
import s from "./fighters.module.css";

export function FighterBoard({ hud, self }: { hud: Hud; self: string }) {
  if (hud.garden) return <OrchardBoard garden={hud.garden} scores={hud.scores} avatars={hud.avatars} self={self} />;
  const scores = [...hud.scores].sort((a, b) =>
    hud.bombTag
      ? (b.points ?? 0) - (a.points ?? 0) || Number(b.id === self) - Number(a.id === self)
      : Number(b.id === self) - Number(a.id === self) || (b.coal ?? 0) - (a.coal ?? 0),
  );
  const Icon = hud.train ? Fire : Trophy;
  const medals = ["#fbbf24", "#cbd5e1", "#f59e0b"];
  return (
    <aside
      data-fighter-board
      data-train={!!hud.clock}
      data-museum={!!hud.museum}
      className={s.board}
      data-many={scores.length > 4}
      aria-label="Bảng đấu"
    >
      <header>
        {hud.museum ? (
          <strong>Trộm Tranh</strong>
        ) : hud.bombTag ? (
          <>
            <strong>Ván {hud.round}/{hud.target}</strong>
            <span>Điểm</span>
          </>
        ) : (
          <>
            <strong>{hud.train ? "Điểm" : "Ván " + hud.round}</strong>
            <span className={s.wins} aria-label={hud.train ? "Điểm nạp than" : `Mục tiêu ${hud.target} ván thắng`}>
              <Icon weight="fill" />
              {hud.train ? "Than" : hud.target}
            </span>
            <span>Hạ / Chết</span>
          </>
        )}
      </header>
      <ul>
        {scores.map((p, index) => {
          const jailed = !!hud.museum?.jailedIds.includes(p.id);
          const isCop = !!hud.museum?.policeIds.includes(p.id);
          const hasBomb = !!hud.bombTag?.holderIds.includes(p.id);
          return (
            <li key={p.id} data-self={p.id === self} data-out={p.out || jailed}>
              <span className={s.avatar} style={{ backgroundImage: `url("${hud.avatars.get(p.id)}")` }}>
                {p.respawn ? (
                  <b aria-label={`Hồi sinh sau ${p.respawn} giây`}>{p.respawn}</b>
                ) : jailed ? (
                  <i className={s.jailBars} aria-label="Đang bị giam" />
                ) : hasBomb ? (
                  <Bomb weight="fill" color="#ff4d4f" aria-label="Đang giữ bom" />
                ) : (
                  p.out && <Skull weight="fill" aria-label="Đã bị loại" />
                )}
              </span>
              <div className={s.data}>
                <div className={s.line}>
                  {p.away && <WifiSlash weight="bold" aria-label="Mất kết nối" />}
                  {hud.bombTag && (
                    <span
                      style={{
                        fontWeight: 900,
                        fontSize: 12,
                        color: medals[index] ?? "#94a3b8",
                        marginRight: 4,
                      }}
                    >
                      #{index + 1}
                    </span>
                  )}
                  <strong title={p.name}>{p.name}</strong>
                  {hud.museum ? (
                    <b>
                      {isCop
                        ? "Cảnh sát"
                        : jailed
                          ? "Bị giam"
                          : hud.museum.role === "thief"
                            ? "Siêu Trộm"
                            : "Ẩn nấp"}
                    </b>
                  ) : hud.bombTag ? (
                    <b aria-label={`${p.points ?? 0} điểm`} style={{ color: "#fbbf24" }}>
                      {p.points ?? 0} đ
                    </b>
                  ) : (
                    <b aria-label={`${p.kills} hạ, ${p.deaths} chết`}>
                      {p.kills}
                      <i>/</i>
                      {p.deaths}
                    </b>
                  )}
                </div>
                {!hud.museum && !hud.bombTag && (
                  <div className={s.life}>
                    {!hud.train && hud.maxHp > 0 && (
                      <>
                        <meter
                          min={0}
                          max={hud.maxHp}
                          value={p.hp}
                          aria-label={`Máu của ${p.name}`}
                          data-low={p.hp <= hud.maxHp * 0.3}
                        />
                        <span>{p.hp} HP</span>
                      </>
                    )}
                    <span className={s.wins} aria-label={hud.train ? `Đã nạp ${p.coal} viên than` : `Thắng ${p.wins} ván`}>
                      <Icon weight="fill" />
                      {p.coal ?? p.wins}
                    </span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
