import { useEffect, useState } from "react";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { museumSpec } from "../../logic/solo/maps/museum";
import type { SoloView } from "../../logic/solo/snapshot";
import s from "./solo.module.css";

const LIMIT = 4;

export function orderItems(v: SoloView, self: string) {
  const m = v.museum;
  const me = v.fighters.find(f => f.id === self);
  if (!m?.order.length || !me?.b.length) return [];
  const spec = museumSpec(m.size);
  const p = readBody(me.b, PART_INDEX.pelvis);
  const items = m.order.filter(id => !m.artworks[id].delivered).map(id => {
    const bag = m.bags.find(b => b.art === id);
    const art = spec.artworks[id];
    const [x, y, z] = art.viewAt;
    const status = !bag ? art.room.replace("Tầng ", "T") : !bag.carrier ? "Túi rơi"
      : bag.carrier === self ? "Bạn cầm" : m.teammates.includes(bag.carrier) ? "Đồng đội" : "Cảnh sát";
    const priority = bag?.carrier === self ? -2 : bag ? -1 :
      (Math.abs(y - p.y) < 2.5 ? 0 : 100) + Math.round(Math.hypot(p.x - x, p.z - z) / 4);
    return { id, title: art.title, status, taken: !!bag, priority };
  });
  return items.length > LIMIT ? items.sort((a, b) => a.priority - b.priority) : items;
}

export function MuseumOrder({ items }: { items: ReturnType<typeof orderItems> }) {
  const [expanded, setExpanded] = useState(false);
  const large = items.length > LIMIT;
  useEffect(() => {
    if (!large) return;
    const toggle = (event: KeyboardEvent) => {
      if (event.code !== "Tab" || !document.pointerLockElement) return;
      event.preventDefault();
      setExpanded(event.type === "keydown");
    };
    const reset = () => setExpanded(false);
    window.addEventListener("keydown", toggle);
    window.addEventListener("keyup", toggle);
    window.addEventListener("blur", reset);
    document.addEventListener("pointerlockchange", reset);
    return () => {
      window.removeEventListener("keydown", toggle);
      window.removeEventListener("keyup", toggle);
      window.removeEventListener("blur", reset);
      document.removeEventListener("pointerlockchange", reset);
    };
  }, [large]);

  return (
    <ul className={s.order} aria-label="Đơn hàng bí mật">
      {(expanded ? items : items.slice(0, LIMIT)).map(t => (
        <li key={t.id} data-taken={t.taken}>
          <b>{t.title}</b> · {t.status}
        </li>
      ))}
      {large && !expanded && <li>Giữ Tab · Xem đủ {items.length} món</li>}
    </ul>
  );
}
