import type { SoloView } from "../../logic/solo/snapshot";
import { items } from "../../logic/solo/items";
import { inTender, JOURNEY, REVIVE } from "../../logic/solo/maps/train";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { FighterBoard } from "./FighterBoard";
import s from "./solo.module.css";

export function hudState(v: SoloView, self: string) {
  const me = v.fighters.find((f) => f.id === self);
  const name = (id: string) => v.scores.find((p) => p.id === id)?.name ?? "";
  const train = v.map === "coal-express";
  const place = train ? "tàu" : "đảo";
  const time = Math.max(0, Math.ceil(JOURNEY - v.seconds - 1e-6));
  const revival = (fighter: typeof me) => {
    if (!train || !fighter?.out || v.phase !== "fight") return 0;
    return Math.max(0, Math.ceil((fighter.out.at ?? 0) + REVIVE - v.seconds - 1e-6));
  };
  const hand = (id?: number) => {
    const w = v.weapons.find((item) => item.id === id);
    return w ? items[w.kind].name + (id === me?.next ? " · F" : "") : "";
  };
  const feed = v.fighters
    .filter((f) => f.out)
    .sort((a, b) => (b.out?.at ?? 0) - (a.out?.at ?? 0))
    .map((f) => {
      const out = f.out!,
        by = name(out.by);
      if (out.cause === "furnace") return by ? `${by} đẩy ${name(f.id)} vào lò` : `${name(f.id)} rơi vào lò`;
      if (out.cause === "fall") return by ? `${by} hất ${name(f.id)} khỏi ${place}` : `${name(f.id)} rơi khỏi ${place}`;
      if (!by) return name(f.id) + " hết máu";
      return by + " hạ " + name(f.id) + (out.weapon ? " bằng " + out.weapon : "");
    });
  const watching = me?.out || !me;
  if (v.delivery && v.phase === "fight" && v.seconds - v.delivery.time < 1.6) {
    feed.unshift(`${name(v.delivery.id)} nạp than +1`);
  }
  return {
    train,
    clock: train ? Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0") : "",
    respawn: revival(me),
    scores: v.scores.map((p) => {
      const fighter = v.fighters.find((f) => f.id === p.id);
      const out = !fighter || !!fighter.out;
      return { ...p, out, respawn: revival(fighter), hp: out ? 0 : fighter.hp };
    }),
    winner: name(v.winner),
    round: v.number,
    phase: v.phase,
    remaining: v.remaining,
    spectator: watching ? name(v.fighters.find((f) => !f.out)?.id ?? "") : "",
    feed,
    maxHp: v.maxHp,
    target: v.target,
    stunned: !watching && me?.stunned,
    left: hand(me?.left),
    right: hand(me?.right),
    passenger: !!me?.passenger,
    atHeap: train && !!me && !me.out && inTender(readBody(me.b, PART_INDEX.pelvis)),
    coalHint: train && v.weapons.some(w => w.owner === self && w.kind === "coal")
      ? me?.onEngine ? "Nạp vào lò +1" : "Đến toa đầu mới ghi điểm"
      : "",
    shared: me?.left !== undefined && me.left === me.right,
  };
}
export type Hud = ReturnType<typeof hudState> & { avatars: ReadonlyMap<string, string> };

export function SoloHud({ hud: v, self }: { hud: Hud; self: string }) {
  const results = v.phase === "done" || v.phase === "result";
  const playable = v.phase === "fight" || results;
  const waiting = v.scores.filter((p) => !p.ready && !p.away);
  const top = Math.max(0, ...v.scores.map((p) => p.coal ?? 0));
  return (
    <div className={s.hud}>
      <FighterBoard hud={v} self={self} />
      {v.train && v.phase === "fight" && (
        <time className={s.raceClock} role="timer" aria-label={`Còn ${v.clock}`}>{v.clock}</time>
      )}
      {results && (
        <div className={s.banner} role="status" aria-live="polite">
          <strong className={s.bannerTitle}>
            {v.train
              ? `${v.winner ? v.winner + " thắng" : "Đồng hạng nhất"} · ${top} điểm`
              : v.winner ? `${v.winner} ${v.phase === "done" ? "thắng trận!" : "thắng ván!"}` : "Hòa ván này!"}
          </strong>
          <span>
            {v.train
              ? `Tàu đã về ga · Chuyến mới sau ${v.remaining} giây`
              : v.phase === "done"
              ? `Trận mới sau ${v.remaining} giây`
              : `${v.winner ? "Ván tiếp theo" : "Đấu lại"} sau ${v.remaining} giây`}
          </span>
        </div>
      )}
      {!results && (v.phase !== "fight" || v.stunned) && (
        <div className={s.center}>
          {v.phase === "loading" && (
            <b>{waiting.length ? "Chờ " + waiting.map((p) => p.name).join(", ") : "Đang chuẩn bị"}</b>
          )}
          {v.phase === "waiting" && <b>Chờ thêm người nối lại · Esc để mở menu</b>}
          {v.phase === "countdown" && <strong key={v.remaining}>{v.remaining}</strong>}
          {v.phase === "fight" && v.stunned && <b>Choáng</b>}
        </div>
      )}
      {playable && (
        <>
          {v.feed.length > 0 && (
            <div className={s.feed}>
              {v.feed.slice(0, 3).map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </div>
          )}
          {v.respawn ? (
            <div className={s.spectator}>Hồi sinh sau {v.respawn} giây{v.spectator && " · Đang xem " + v.spectator}</div>
          ) : v.train && results ? null : v.spectator ? (
            <div className={s.spectator}>Đang xem {v.spectator} · {v.train ? "Chờ chuyến sau" : "Chờ ván sau"}</div>
          ) : v.passenger ? (
            <p className={s.status}>F · Quăng đối thủ</p>
          ) : v.left || v.right ? (
            <p className={s.status}>
              {v.left && (v.shared ? "Hai tay" : "Trái") + " · " + v.left}
              {v.left && v.right && !v.shared && "    /    "}
              {v.right && !v.shared && "Phải · " + v.right}
              {v.coalHint && "  ·  " + v.coalHint}
            </p>
          ) : v.train ? (
            <p className={s.status}>{v.atHeap
              ? "Giữ chuột trái hoặc phải để lấy than"
              : "Kho than ở toa cuối · Space nhảy · F đẩy hoặc quăng người"}</p>
          ) : null}
        </>
      )}
    </div>
  );
}
