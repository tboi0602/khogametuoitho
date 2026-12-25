import { Trophy } from "@phosphor-icons/react";
import type { SoloView } from "../../logic/solo/snapshot";
import { items } from "../../logic/solo/items";
import { FighterBoard } from "./FighterBoard";
import s from "./solo.module.css";
import menu from "./menu.module.css";

export function hudState(v: SoloView, self: string) {
  const me = v.fighters.find((f) => f.id === self);
  const name = (id: string) => v.scores.find((p) => p.id === id)?.name ?? "";
  const hand = (id?: number) => {
    const w = v.weapons.find((item) => item.id === id);
    return w ? items[w.kind].name + (id === me?.next ? " · F" : "") : "Trống";
  };
  const eliminated = v.fighters
    .filter((f) => f.out)
    .sort((a, b) => (b.out?.at ?? 0) - (a.out?.at ?? 0))
    .map((f) => {
      const out = f.out!,
        by = name(out.by);
      if (out.cause === "fall") return by ? by + " hất " + name(f.id) + " khỏi đảo" : name(f.id) + " rơi khỏi đảo";
      return by + " hạ " + name(f.id) + " bằng " + out.weapon;
    });
  const watching = me?.out || !me;
  return {
    scores: v.scores.map((p) => {
      const fighter = v.fighters.find((f) => f.id === p.id);
      const out = !fighter || !!fighter.out;
      return { ...p, out, hp: out ? 0 : fighter.hp };
    }),
    winner: name(v.winner),
    round: v.number,
    phase: v.phase,
    remaining: v.remaining,
    spectator: watching ? name(v.fighters.find((f) => !f.out)?.id ?? "") : "",
    eliminated,
    hp: me?.hp ?? 0,
    maxHp: v.maxHp,
    target: v.target,
    stunned: me?.stunned,
    left: hand(me?.left),
    right: hand(me?.right),
  };
}
export type Hud = ReturnType<typeof hudState> & { avatars: ReadonlyMap<string, string> };

export function SoloHud({
  hud: v,
  self,
  exit,
  replay,
  lounge,
}: {
  hud: Hud;
  self: string;
  exit: () => void;
  replay?: () => void;
  lounge?: () => void;
}) {
  const results = v.phase === "done" || v.phase === "result";
  const ranking = [...v.scores].sort((a, b) => b.wins - a.wins);
  const waiting = v.scores.filter((p) => !p.ready && !p.away);
  return (
    <>
      <div className={s.hud}>
        {!results && <FighterBoard hud={v} self={self} />}
        {!results && (
          <div className={s.center}>
            {v.phase === "loading" && (
              <b>{waiting.length ? "Chờ " + waiting.map((p) => p.name).join(", ") : "Đang chuẩn bị"}</b>
            )}
            {v.phase === "waiting" && <b>Chờ thêm người nối lại · Esc để mở menu</b>}
            {v.phase === "countdown" && <strong key={v.remaining}>{v.remaining}</strong>}
            {v.phase === "fight" && v.stunned && <b>Choáng</b>}
          </div>
        )}
        {v.phase === "fight" && (
          <>
            <div className={s.feed}>
              {v.eliminated.slice(0, 3).map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </div>
            {v.spectator ? (
              <div className={s.spectator}>Đang xem {v.spectator} · Chờ ván sau</div>
            ) : (
              <div className={s.status}>
                <b>
                  {v.hp} / {v.maxHp} HP
                </b>
                <div>
                  <i style={{ width: (v.hp / v.maxHp) * 100 + "%" }} />
                </div>
                <span>Trái · {v.left}</span>
                <span>Phải · {v.right}</span>
              </div>
            )}
          </>
        )}
      </div>
      {results && (
        <div className={menu.overlay}>
          <section className={menu.main}>
            <p className={menu.kicker}>SOLO · {v.phase === "done" ? "Thắng trận" : "Ván " + v.round}</p>
            <h2 className={s.winner}>{v.winner ? v.winner + " thắng!" : "Hòa ván này"}</h2>
            <div>
              {v.eliminated.map((line, i) => (
                <p className={s.reason} key={i}>
                  {line}
                </p>
              ))}
            </div>
            <ol className={menu.results}>
              {ranking.map((p) => (
                <li key={p.id} className={p.id === self ? menu.self : undefined}>
                  <span>{1 + ranking.filter((o) => o.wins > p.wins).length}</span>
                  <span className={menu.name}>{p.name}</span>
                  <span className={s.kd}>
                    {p.kills}/{p.deaths} <small>hạ/chết</small>
                  </span>
                  <b>
                    <Trophy weight="fill" aria-label="Ván thắng" /> {p.wins}/{v.target}
                  </b>
                </li>
              ))}
            </ol>
            {v.phase === "result" ? (
              <p>
                {v.winner ? "Ván tiếp theo" : "Đấu lại, giữ nguyên điểm"} sau {v.remaining} giây
              </p>
            ) : (
              <nav className={menu.options}>
                {replay ? (
                  <button type="button" className={menu.option} data-main="true" onClick={replay}>
                    Chơi lại
                  </button>
                ) : (
                  <p>Chờ chủ phòng chọn trận tiếp theo…</p>
                )}
                {lounge && (
                  <button type="button" className={menu.option} onClick={lounge}>
                    Đổi map
                  </button>
                )}
                <button type="button" className={menu.option} onClick={exit}>
                  Rời phòng
                </button>
              </nav>
            )}
          </section>
        </div>
      )}
    </>
  );
}
