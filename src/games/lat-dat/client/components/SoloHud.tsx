import { Bomb, Key, Palette } from "@phosphor-icons/react";
import type { SoloView } from "../../logic/solo/snapshot";
import { items } from "../../logic/solo/items";
import { inTender, JOURNEY, REVIVE } from "../../logic/solo/maps/train";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { FighterBoard } from "./FighterBoard";
import { PlayerHealth } from "./PlayerHealth";
import { EscapeRing } from "./EscapeRing";
import { MuseumOrder, orderItems } from "./MuseumOrder";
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
    Math.ceil((museum ? museum.duration : orchard?.settings.duration ?? v.trainSettings?.duration ?? JOURNEY) - v.seconds - 1e-6),
  );
  const revival = (fighter: typeof me) => {
    if (!timed || museum || !fighter?.out || v.phase !== "fight") return 0;
    const delay = train ? v.trainSettings?.revive ?? REVIVE : fighter.out.cause === "caught" ? orchard?.settings.jail ?? 0 : 3;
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
      if (out.cause === "bomb") return by ? `${name(f.id)} bị bom của ${by} nổ bay màu!` : `${name(f.id)} bị bom nổ bay màu!`;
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
    bombTag: v.bombTag
      ? {
          bombs: v.bombTag.bombs,
          mine: v.bombTag.bombs.find((b) => b.holder === self) ?? null,
          holderIds: v.bombTag.bombs.map((b) => b.holder),
          wave: v.bombTag.wave,
          half: v.bombTag.half,
          maxHalf: v.bombTag.maxHalf,
          shrinking: v.bombTag.shrinking,
          awards: v.bombTag.awards.map((a) => ({
            place: a.place,
            bonus: a.bonus,
            name: name(a.id),
          })),
        }
      : null,
    garden: orchardHud(v, self),
    guarding: orchard?.guards.some(k=>k.id===self),
    museum: museum
      ? {
          swapped: museum.swapped,
          security: museum.security,
          targets: orderItems(v, self),
          goal: museum.goal,
          minSimilarity: museum.minSimilarity,
          exitOpen: museum.exitOpen,
          gate: museum.gate.found
            ? museum.swapped >= museum.goal ? "Đến cổng Nam · E mở" : "Đã có chìa cổng Nam"
            : museum.gate.clue ? "Tìm chìa · " + museum.gate.clue : "Tìm chìa cổng Nam",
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
      {v.bombTag && v.phase === "fight" && (
        <div
          style={{
            position: "fixed",
            top: 16,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            pointerEvents: "none",
            zIndex: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 18px",
              borderRadius: 999,
              background: v.bombTag.mine ? "rgba(220, 38, 38, 0.94)" : "rgba(15, 23, 42, 0.78)",
              color: "#fff",
              fontWeight: 800,
              fontSize: v.bombTag.mine ? 18 : 14,
              boxShadow: v.bombTag.mine ? "0 0 24px rgba(239, 68, 68, 0.75)" : "0 4px 12px rgba(0,0,0,0.3)",
            }}
            role="status"
            aria-live="polite"
          >
            <Bomb size={v.bombTag.mine ? 22 : 18} weight="fill" />
            {v.bombTag.mine
              ? `BẠN ĐANG GIỮ BOM! ${v.bombTag.mine.hidden ? "?" : `${v.bombTag.mine.left}s`} — CHẠM ĐỂ TRUYỀN!`
              : v.bombTag.bombs.length > 0
                ? `${v.bombTag.bombs.length} bom đang đếm ngược · Né người giữ bom!`
                : "Chuẩn bị phát bom..."}
          </div>
          {(v.bombTag.shrinking || v.bombTag.half < v.bombTag.maxHalf - 0.4) && (
            <div
              style={{
                padding: "3px 12px",
                borderRadius: 999,
                background: v.bombTag.shrinking ? "rgba(234, 88, 12, 0.9)" : "rgba(15, 23, 42, 0.65)",
                color: "#fef08a",
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {v.bombTag.shrinking
                ? `Khu mỏ đang thu hẹp · Đợt ${v.bombTag.wave}`
                : `Độ rộng mỏ: ${Math.round(v.bombTag.half * 2)}m × ${Math.round(v.bombTag.half * 2)}m`}
            </div>
          )}
        </div>
      )}
      {v.clock && v.phase === "fight" && (
        <time className={s.raceClock} data-orchard={!!v.garden} role="timer" aria-label={`Còn ${v.clock}`}>{v.clock}</time>
      )}
      {v.museum && (
        <aside className={s.museumProgress} data-open={v.museum.exitOpen} aria-label="Tiến trình trộm tranh">
          <div className={s.museumProgressHead}>
            <Palette weight="fill" size={22} />
            <span>{v.museum.exitOpen ? "Cổng Nam đã mở!" : "Đã giao"}</span>
          </div>
          <div className={s.museumProgressValue}>
            <strong>{v.museum.swapped}</strong>
            <small>/ {v.museum.goal} tác phẩm</small>
          </div>
          <div className={s.museumProgressTrack} aria-hidden="true">
            <i style={{ width: `${Math.min(100, Math.round((v.museum.swapped / Math.max(1, v.museum.goal)) * 100))}%` }} />
          </div>
          {v.phase === "fight" && !v.museum.exitOpen && v.museum.role === "thief" && (
            <span className={s.gateObjective}><Key weight="fill" size={17} /> {v.museum.gate}</span>
          )}
          {v.phase === "fight" && v.museum.targets.length > 0 && (
            <MuseumOrder items={v.museum.targets} />
          )}
          {v.phase === "fight" && v.museum.security.offline > 0 && (
            <span className={s.cameraOff}>Camera tắt · {v.museum.security.offline}s</span>
          )}
        </aside>
      )}
      {v.phase === "fight" && v.museum && v.museum.security.danger > 0 && (
        <span className={s.cameraWarning} data-modal={v.museum.photoOpen >= 0 || v.museum.painting >= 0 || v.museum.artifactOpen >= 0}>Camera đang quét · {v.museum.security.danger}%</span>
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
              ? `Đã giao ${v.museum.swapped}/${v.museum.goal} · Ván mới sau ${v.remaining} giây`
              : v.garden
                ? (v.garden.swept ? "Đã bắt hết trộm" : v.garden.score + "/" + v.garden.goal + " điểm") + " · Bốc thăm lại sau " + v.remaining + " giây"
                : v.bombTag && v.bombTag.awards.length > 0
                  ? `${v.bombTag.awards.map((a) => `#${a.place} ${a.name} +${a.bonus}đ`).join(" · ")} · ${v.phase === "done" ? "Trận mới" : "Ván tiếp theo"} sau ${v.remaining} giây`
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
            <b>{waiting.length ? "Chờ chủ phòng bắt đầu" : "Đang chuẩn bị"}</b>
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
                  <div className={s.keySlot} aria-label="Đang giữ chìa phòng giam">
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
