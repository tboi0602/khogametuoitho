import { Key, Palette } from "@phosphor-icons/react";
import type { SoloView } from "../../logic/solo/snapshot";
import { items } from "../../logic/solo/items";
import { inTender, JOURNEY, REVIVE } from "../../logic/solo/maps/train";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { FighterBoard } from "./FighterBoard";
import { PlayerHealth } from "./PlayerHealth";
import { EscapeRing } from "./EscapeRing";
import { museumAlert, museumNotion } from "./museum-hud";
import { orchardHud } from "./orchard-hud";
import { OrchardGoal } from "./OrchardBoard";
import s from "./solo.module.css";

export function hudState(v: SoloView, self: string) {
  const me = v.fighters.find((f) => f.id === self);
  const name = (id: string) => v.scores.find((p) => p.id === id)?.name ?? "";
  const train = v.map === "coal-express";
  const orchard = v.orchard;
  const museum = v.museum;
  const timed = train || !!orchard || !!museum;
  const place = train ? "tàu" : "đảo";
  const time = Math.max(
    0,
    Math.ceil((museum ? museum.duration : orchard?.settings.duration ?? JOURNEY) - v.seconds - 1e-6),
  );
  const revival = (fighter: typeof me) => {
    if (!timed || museum || !fighter?.out || v.phase !== "fight") return 0;
    const delay = train ? REVIVE : fighter.out.cause === "caught" ? orchard?.settings.jail ?? 0 : 3;
    return Math.max(0, Math.ceil((fighter.out.at ?? 0) + delay - v.seconds - 1e-6));
  };
  const hand = (id?: number) => {
    const w = v.weapons.find((item) => item.id === id);
    return w ? items[w.kind].name + (id === me?.next ? " · F" : "") : "";
  };
  const feed = orchard ? [] : v.fighters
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
    garden: orchardHud(v, self),
    guarding: orchard?.guards.some(k=>k.id===self),
    museum: museum
      ? {
          swapped: museum.swapped,
          goal: museum.goal,
          minSimilarity: museum.minSimilarity,
          exitOpen: museum.exitOpen,
          winnerTeam: museum.winnerTeam,
          role: museum.self?.role ?? ("thief" as const),
          jailed: !!museum.self?.jailed,
          jailedIds: museum.jailed,
          policeIds: museum.police,
          photoOpen: museum.self?.photoOpen ?? -1,
          painting: museum.self?.painting ?? -1,
          artifactOpen: museum.self?.artifactOpen ?? -1,
          escapePhase: museum.escapePhase,
          heistStage: museum.self?.heistStage ?? ("idle" as const),
          uvOn: !!museum.self?.uvOn,
          hasKey: !!museum.self?.hasKey,
          admiring: museum.self?.admiring ?? -1,
          alert: museumAlert(v),
          notion: museumNotion(v, self),
        }
      : null,
    clock: timed ? Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0") : "",
    respawn: revival(me),
    scores: v.scores.map((p) => {
      const fighter = v.fighters.find((f) => f.id === p.id);
      const out = !fighter || !!fighter.out;
      return { ...p, out, caught:fighter?.out?.cause==="caught", respawn: revival(fighter), hp: out ? 0 : fighter.hp };
    }),
    winner: name(v.winner),
    round: v.number,
    phase: v.phase,
    remaining: v.remaining,
    spectator: watching && !train ? name(v.fighters.find((f) => !f.out && f.b.length)?.id ?? "") : "",
    feed,
    maxHp: v.maxHp,
    target: v.target,
    stunned: !watching && me?.stunned,
    escapePresses: me?.escapePresses,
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
  const player = v.scores.find((p) => p.id === self);
  return (
    <div className={s.hud}>
      <FighterBoard hud={v} self={self} />
      {playable && v.escapePresses !== undefined && <EscapeRing presses={v.escapePresses} />}
      {v.phase === "fight" && !v.clock && v.maxHp > 0 && player && !player.out && (
        <PlayerHealth hp={player.hp} maxHp={v.maxHp} />
      )}
      {v.clock && v.phase === "fight" && (
        <time className={s.raceClock} data-orchard={!!v.garden} role="timer" aria-label={`Còn ${v.clock}`}>{v.clock}</time>
      )}
      {v.museum && (
        <aside className={s.museumProgress} data-open={v.museum.exitOpen} aria-label="Tiến trình trộm tranh">
          <div className={s.museumProgressHead}>
            <Palette weight="fill" size={22} />
            <span>{v.museum.exitOpen ? "Cửa Thoát Hiểm đã mở!" : "Tranh đã trộm"}</span>
          </div>
          <div className={s.museumProgressValue}>
            <strong>{v.museum.swapped}</strong>
            <small>/ {v.museum.goal} tác phẩm</small>
          </div>
          <div className={s.museumProgressTrack} aria-hidden="true">
            <i style={{ width: `${Math.min(100, Math.round((v.museum.swapped / Math.max(1, v.museum.goal)) * 100))}%` }} />
          </div>
        </aside>
      )}
      {v.phase === "fight" && v.garden && <OrchardGoal garden={v.garden} />}
      {v.phase === "fight" && v.museum?.alert && v.museum.painting < 0 && v.museum.photoOpen < 0 && v.museum.artifactOpen < 0 && (
        <div
          className={s.museumAlert}
          data-tone={v.museum.alert.tone}
          role="alert"
          aria-live="assertive"
        >
          <div className={s.museumAlertRow}>
            <span className={s.museumAlertBadge}>
              <i className={s.museumAlertDot} aria-hidden="true" />
              {v.museum.alert.badge}
            </span>
            <strong className={s.museumAlertText}>{v.museum.alert.text}</strong>
          </div>
          {v.museum.alert.sub && <span className={s.museumAlertSub}>{v.museum.alert.sub}</span>}
          {v.museum.alert.progress !== undefined && (
            <div className={s.museumAlertBar} aria-hidden="true">
              <i style={{ width: `${v.museum.alert.progress}%` }} />
            </div>
          )}
        </div>
      )}
      {results && (
        <div className={s.banner} role="status" aria-live="polite">
          <strong className={s.bannerTitle}>
            {v.museum
              ? v.museum.winnerTeam === "thieves"
                ? "Phe Trộm tẩu thoát thành công!"
                : "Cảnh sát bảo vệ bảo tàng thành công!"
              : v.garden
                ? v.garden.winner === "neighbors" ? "Hàng xóm giữ được vườn!" : "Phe Trộm thắng!"
                : v.clock
                  ? `${v.winner ? v.winner + " thắng" : "Đồng hạng nhất"} · ${top} điểm`
                  : v.winner
                    ? `${v.winner} ${v.phase === "done" ? "thắng trận!" : "thắng ván!"}`
                    : "Hòa ván này!"}
          </strong>
          <span>
            {v.museum
              ? `Tranh đã tráo: ${v.museum.swapped}/${v.museum.goal} · Ván mới sau ${v.remaining} giây`
              : v.garden
                ? (v.garden.swept ? "Đã bắt hết trộm" : v.garden.score + "/" + v.garden.goal + " điểm") + " · Bốc thăm lại sau " + v.remaining + " giây"
                : v.train
                  ? `Tàu đã về ga · Chuyến mới sau ${v.remaining} giây`
                  : v.phase === "done"
                    ? `Trận mới sau ${v.remaining} giây`
                    : `${v.winner ? "Ván tiếp theo" : "Đấu lại"} sau ${v.remaining} giây`}
          </span>
        </div>
      )}
      {!results && (v.phase !== "fight" || (v.stunned && !v.garden)) && (
        <div className={s.center}>
          {v.phase === "loading" && (
            <b>{waiting.length ? "Chờ " + waiting.map((p) => p.name).join(", ") : "Đang chuẩn bị"}</b>
          )}
          {v.phase === "waiting" && <b>Chờ thêm người nối lại · Esc để mở menu</b>}
          {v.phase === "countdown" && <strong key={v.remaining}>{v.remaining}</strong>}
          {v.phase === "countdown" && v.garden && <b>{v.guarding ? "Hàng xóm" : "Trộm"}</b>}
          {v.phase === "countdown" && v.museum && (
            <b>{v.museum.role === "police" ? "Cảnh sát" : "Siêu Trộm"}</b>
          )}
          {v.phase === "fight" && v.stunned && <b>Choáng</b>}
        </div>
      )}
      {playable && !v.garden && (
        <>
          {v.feed.length > 0 && (
            <div className={s.feed}>
              {v.feed.slice(0, 3).map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </div>
          )}
          {v.respawn ? (
            <div className={s.spectator}>Hồi sinh sau {v.respawn} giây{v.train && " · Camera tự do"}</div>
          ) : v.clock && results ? null : v.spectator ? (
            <div className={s.spectator}>Đang xem {v.spectator} · Chờ ván sau</div>
          ) : v.museum ? (
            v.museum.painting < 0 && v.museum.photoOpen < 0 && v.museum.artifactOpen < 0 && (
              <>
                {v.museum.notion && v.escapePresses === undefined && (
                  <div
                    className={s.museumNotion}
                    data-has-key={v.museum.role === "thief" && v.museum.hasKey}
                    role="status"
                    aria-live="polite"
                  >
                    {v.museum.notion.progress !== undefined ? (
                      <div className={s.notionBarWrap}>
                        <span>{v.museum.notion.progressLabel}</span>
                        <div className={s.notionBar}>
                          <i style={{ width: `${v.museum.notion.progress}%` }} />
                        </div>
                      </div>
                    ) : (
                      v.museum.notion.items.map((item, idx) => (
                        <span key={idx} className={s.notionPill} data-tone={item.tone}>
                          {item.key && <kbd>{item.key}</kbd>}
                          {item.label}
                        </span>
                      ))
                    )}
                  </div>
                )}
                {v.museum.role === "thief" && v.museum.hasKey && (
                  <div className={s.keySlot} aria-label="Đang giữ Chìa khoá">
                    <Key weight="fill" size={30} />
                    <kbd>E</kbd>
                  </div>
                )}
              </>
            )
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
