import { recovery } from "../../logic/wendigo";
import { maps } from "../../logic/maps";
import {
  Compass,
  Leaf,
  MoonStars,
  SunHorizon,
  ArrowUp,
  Footprints,
  Eye,
} from "@phosphor-icons/react";
import {
  bearing,
  distance,
  forage,
  nearDoor,
  doorway,
  inside,
} from "../../logic/forest";
import type { View } from "../../logic/rules";
import { Binoculars } from "./Binoculars";
import { Roster } from "./Roster";
import styles from "../game.module.css";

export function Hud({
  v,
  keys,
  zoom,
  connectedIds,
}: {
  zoom: number;
  v: View;
  keys: Set<string>;
  connectedIds?: readonly string[];
}) {
  const me = v.actors[v.me],
    hunter = v.hunter;
  if (!me) return null;
  const atDoor = me.alive && !v.hide && (hunter || v.night) && nearDoor(me);
  const goal = hunter
    ? doorway
    : v.night
      ? undefined
      : forage[v.map]
          .filter((_, i) => v.berries[i])
          .sort((a, b) => distance(a, me) - distance(b, me))[0];
  const waiting = hunter && !!v.hide;
  const buttons = [
    ["ArrowLeft", "↶"],
    ["KeyW", "↑"],
    ["ArrowRight", "↷"],
    ["KeyS", "↓"],
    ["ShiftLeft", "Chạy"],
  ];
  if (!me.alive) buttons.push(["Space", "Lên"], ["KeyC", "Xuống"]);
  else if (!waiting) {
    if (atDoor) buttons.push(["KeyE", v.open ? "Đóng" : "Mở"]);
    if (!hunter && !v.night) buttons.push(["KeyR", "Xì hơi"]);
    if (!hunter) buttons.push(["Space", "Nhảy"]);
    if ((hunter && !v.night) || (!hunter && v.night))
      buttons.push(["KeyF", hunter ? "Bắn" : "Vồ"]);
    if (!hunter && !v.night) buttons.push(["KeyE", "Ăn"]);
    if (!hunter && !v.night) buttons.push(["KeyQ", "Trêu"]);
  }
  const seconds = v.hide || v.time;
  const role = !me.alive
    ? "Camera tự do"
    : hunter
      ? "Thợ săn"
      : v.night
        ? "Quỷ hươu"
        : "Hươu";
  const mission =
    v.change && me.alive
      ? v.change.phase === "warning"
        ? "Trăng máu đang lên"
        : hunter
          ? "Quỷ hươu thức tỉnh"
          : v.change.phase === "morph"
            ? "Đang biến hình"
            : "Chuẩn bị săn ngược"
      : !me.alive
        ? "Đang quan sát"
        : v.hide
          ? hunter
            ? "Chờ đàn hươu đi trốn"
            : "Tìm chỗ trốn"
          : v.night
            ? hunter
              ? "Thoát khỏi bầy quỷ"
              : "Vồ thợ săn"
            : hunter
              ? inside(me) && !v.open
                ? "Đến gần cửa và nhấn E"
                : "Tìm hươu giả dạng"
              : "Hòa vào đàn";
  return (
    <>
      {hunter && v.aim && <Binoculars zoom={zoom} />}
      <div className={styles.leftRail}>
        {!v.winner && (
          <div className={styles.stats}>
            <div className={styles.profile}>
              {hunter ? (
                <Compass size={35} weight="duotone" />
              ) : (
                <Footprints size={32} weight="duotone" />
              )}
              <div>
                <small>{maps.find((m) => m.value === v.map)?.label}</small>
                <strong>{role}</strong>
              </div>
            </div>
            {me.alive && (
              <>
                {" "}
                <div className={styles.vital}>
                  <Eye size={17} /> Tỉnh táo <b>{v.sanity} / 3</b>
                </div>
                <div className={styles.meter}>
                  <i style={{ transform: "scaleX(" + v.sanity / 3 + ")" }} />
                </div>
                {!hunter && !v.night && (
                  <>
                    <div className={styles.vital}>
                      <Leaf size={16} />
                      Độ no <b>{v.food}%</b>
                    </div>
                    <div className={styles.meter}>
                      <i
                        style={{
                          transform: "scaleX(" + v.food / 100 + ")",
                          background: "#99de87",
                        }}
                      />
                    </div>
                  </>
                )}
              </>
            )}{" "}
          </div>
        )}
        <Roster v={v} connectedIds={connectedIds} />
      </div>
      {!v.winner && (
        <>
          <div
            className={styles.timer}
            key={v.hide ? "hide" : v.night ? "night" : "day"}
          >
            <div>
              {v.night ? (
                <MoonStars size={21} weight="fill" />
              ) : (
                <SunHorizon size={22} weight="fill" />
              )}
              <strong className={seconds <= 5 ? styles.urgent : undefined}>
                {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                {String(seconds % 60).padStart(2, "0")}
              </strong>
            </div>
            <span>
              {me.alive && !v.change && v.edge - Math.max(Math.abs(me.x), Math.abs(me.z)) < 1.5
                ? "Sát rìa bản đồ · Quay lại"
                : mission}
            </span>
          </div>
          <div className={styles.tracker}>
            <span>{v.remaining} hươu còn lại</span>
            {v.hunters > 1 && (
              <span>
                {" "}
                · {
                  v.actors.slice(0, v.hunters).filter((a) => a.alive).length
                }{" "}
                thợ săn
              </span>
            )}
            {(!hunter ||
              (!waiting && inside(me)) ||
              (v.night && !inside(me))) &&
              goal &&
              me.alive && (
                <strong>
                  <ArrowUp
                    weight="bold"
                    size={21}
                    style={{
                      transform:
                        "rotate(" + (bearing(me, goal) - me.yaw) + "rad)",
                    }}
                  />
                  {hunter
                    ? inside(me)
                      ? "Cửa ra"
                      : "Nhà gỗ"
                    : "nutrition" in goal
                      ? "Quả +" + goal.nutrition + "%"
                      : "Quả đỏ"}{" "}
                  · {Math.ceil(distance(me, goal))} m
                </strong>
              )}
          </div>
          {me.alive && !waiting && hunter && !v.night && !v.aim && (
            <div
              className={styles.focus}
              data-drawn={v.draw}
              style={{ opacity: v.ready ? 1 : 0.45 }}
            >
              {v.draw ? null : "＋"}
            </div>
          )}
          {me.alive && me.spirit && !v.change && !v.winner && (
            <div
              aria-label={
                v.attackCooldown
                  ? "Đang hồi đòn"
                  : v.inReach
                    ? "Trong tầm vồ"
                    : "Tâm vồ"
              }
              className={styles.clawFocus}
              data-close={v.inReach}
              data-strike={me.strike}
              data-cooling={v.attackCooldown > 0}
            >
              <i
                style={{
                  background: `conic-gradient(currentColor ${(1 - v.attackCooldown / recovery) * 360}deg, transparent 0deg)`,
                }}
              />
            </div>
          )}
        </>
      )}
      {v.change || v.winner ? null : v.flash > 0 ? (
        <div className={styles.notice}>{v.feedback}</div>
      ) : (
        atDoor && (
          <div className={styles.notice}>
            <kbd>E</kbd>
            {v.open ? "Đóng cửa" : "Mở cửa"}
          </div>
        )
      )}
      {v.night && <div className={styles.dusk} />}
      <div className={styles.pad} hidden={!!v.change && me.alive}>
        {buttons.map(([code, label]) => (
          <button
            key={code}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              keys.add(code);
              if (["Space", "KeyE", "KeyF", "KeyQ", "KeyR"].includes(code))
                keys.add("tap:" + code);
            }}
            onLostPointerCapture={() => keys.delete(code)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
