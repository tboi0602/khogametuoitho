import { mapInfo } from "../../logic/maps/catalog";
import { inZone } from "../../logic/lobby";
import type { View } from "../../logic/rules";
import s from "./lobby.module.css";

export default function LobbyHud({
  v,
  id,
  hunter,
  locked,
  focus,
}: {
  v: View;
  id: string;
  hunter: string;
  locked: boolean;
  focus: () => void;
}) {
  const me = v.lobby.find((p) => p.id === id);
  if (!me) return null;
  const inside = inZone(me);
  const count = v.lobby.filter(inZone).length;
  const lottery = !v.solo && count === v.lobby.length;
  const portal = v.phase === "portal";
  const staying = portal && !v.solo && v.seeker === id;
  return (
    <>
      {portal && !staying && (
        <div
          className={s.warp}
          style={{ opacity: Math.max(0, 1 - v.time / 0.42) }}
        />
      )}
      <section className={s.status}>
        <strong data-active={inside || (portal && !staying)}>
          {mapInfo(v.eye.mapId).label} ·{" "}
          {portal
            ? staying
              ? "Bạn là thợ săn"
              : "Đang qua cổng"
            : v.solo
              ? "Tô rồi đi tìm"
              : inside
                ? "Đã chọn trốn"
                : "Đứng ngoài · Có thể làm thợ săn"}
        </strong>
        {!portal && !v.solo && (
          <div className={s.seats} aria-hidden="true">
            {v.lobby.map((p) => (
              <i key={p.id} data-inside={inZone(p)} />
            ))}
          </div>
        )}
        {(lottery || (portal && !staying && !v.solo)) && (
          <p>
            {portal
              ? "Thợ săn · " + hunter
              : "Tất cả đều chọn trốn. Game sẽ bốc thăm thợ săn."}
          </p>
        )}
        {!portal && (
          <div>
            {!v.solo && (
              <span>
                {count}/{v.lobby.length} chọn trốn
              </span>
            )}
            {!locked && <button onClick={focus}>Nhấp để xoay góc nhìn</button>}
          </div>
        )}
      </section>
    </>
  );
}
