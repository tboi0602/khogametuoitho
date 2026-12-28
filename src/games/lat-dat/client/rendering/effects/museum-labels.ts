import { DRAWERS, searchPlaces, storeX } from "../../../logic/solo/maps/museum-storage";
import { PART_INDEX } from "../../../logic/ragdoll/anatomy";
import { readBody } from "../../../logic/snapshot";
import type { V3 } from "../../../logic/math";
import { museumStations } from "../../../logic/solo/museum/mission";
import { museumSpec, sameFloor } from "../../../logic/solo/maps/museum";
import type { SoloView } from "../../../logic/solo/snapshot";
import { museumInteractions, type MuseumObjectPrompt } from "../../components/museum-hud";

type LabelSlot = { x: number; y: number; width: number };
type Project = (point: V3) => number[] | undefined;

const KEY_COLORS: Record<MuseumObjectPrompt["tone"], { bg: string; fg: string }> = {
  gold: { bg: "#fde047", fg: "#172554" },
  green: { bg: "#4ade80", fg: "#052e16" },
  purple: { bg: "#d8b4fe", fg: "#3b0764" },
};

function drawBadge(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  labels: LabelSlot[],
  overlaps: (x: number, y: number, w: number) => boolean,
) {
  const width = c.measureText(text).width + 20;
  if (overlaps(x, y, width)) return;
  labels.push({ x, y, width });
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x - width / 2, y - 14, width, 26, 9);
  c.fill();
  c.fillStyle = fg;
  c.fillText(text, x, y + 4);
}

/** Simple clean white text with crisp dark stroke (NO colored box!) for Thief teammates. */
function drawPlainName(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fg: string,
  labels: LabelSlot[],
  overlaps: (x: number, y: number, w: number) => boolean,
) {
  const width = c.measureText(text).width + 10;
  if (overlaps(x, y, width)) return;
  labels.push({ x, y, width });
  c.lineJoin = "round";
  c.lineWidth = 3.5;
  c.strokeStyle = "rgba(8, 15, 28, 0.85)";
  c.strokeText(text, x, y + 4);
  c.fillStyle = fg;
  c.fillText(text, x, y + 4);
}

/** Compact floating 3D keycap pill drawn directly above the currently interactable object! */
function drawKeyPrompt(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  items: readonly MuseumObjectPrompt[],
  labels: LabelSlot[],
  overlaps: (x: number, y: number, w: number) => boolean,
) {
  let totalW = 12;
  const parts = items.map((it) => {
    const labelW = c.measureText(it.label).width;
    const itemW = 22 + 6 + labelW;
    totalW += itemW;
    return { ...it, itemW, colors: KEY_COLORS[it.tone] };
  });
  totalW += Math.max(0, items.length - 1) * 10;
  if (overlaps(x, y, totalW)) return;
  labels.push({ x, y, width: totalW });

  const left = x - totalW / 2;
  c.fillStyle = "rgba(13, 24, 42, 0.86)";
  c.strokeStyle = "rgba(255, 255, 255, 0.3)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(left, y - 14, totalW, 28, 10);
  c.fill();
  c.stroke();

  let cursor = left + 7;
  const prevAlign = c.textAlign;
  for (const part of parts) {
    c.fillStyle = part.colors.bg;
    c.beginPath();
    c.roundRect(cursor, y - 9, 20, 18, 5);
    c.fill();
    c.textAlign = "center";
    c.fillStyle = part.colors.fg;
    c.fillText(part.key, cursor + 10, y + 4);

    c.textAlign = "left";
    c.fillStyle = "#f8fafc";
    c.fillText(part.label, cursor + 25, y + 4);
    cursor += part.itemW + 10;
  }
  c.textAlign = prevAlign;
}

/**
 * Clean 3D labels & strict object-anchored key prompts for Museum Heist:
 * - Simple pure white text above Thief teammates (NO background box; hidden from Police!)
 * - Clear Police badges above Police heads
 * - Floating `[Q]` / `[E]` keycap prompts appear ONLY directly above the exact object(s)
 *   that are genuinely within interaction reach right now (`museumInteractions`).
 */
export function museumLabels(
  c: CanvasRenderingContext2D,
  view: SoloView,
  self: string,
  project: Project,
  labels: LabelSlot[],
  overlaps: (x: number, y: number, w: number) => boolean,
) {
  const m = view.museum;
  if (!m) return;
  const spec = museumSpec(m.size);
  const me = view.fighters.find((f) => f.id === self && !f.out && f.b.length);
  const myPos = me ? readBody(me.b, PART_INDEX.pelvis) : null;
  const isCop = m.self?.role === "police";

  const { q, e } = museumInteractions(view, self);
  // Reserve space for actions before adding optional teammates and waypoints.
  const prompt = (item: MuseumObjectPrompt, items: MuseumObjectPrompt[]) => {
    const pt = project({ x: item.at[0], y: item.at[1], z: item.at[2] });
    if (!pt) return;
    const margin = 8 + items.reduce((width, entry) => width + c.measureText(entry.label).width + 60, 0) / 2;
    drawKeyPrompt(c, Math.max(margin, Math.min(c.canvas.clientWidth - margin, pt[0])),
      Math.max(20, Math.min(c.canvas.clientHeight - 20, pt[1])), items, labels, overlaps);
  };
  if (q && e && (q.kind === "nextDrawer" || (q.artwork !== undefined && q.artwork === e.artwork))) {
    prompt(e, [q, e]);
  } else {
    if (e) prompt(e, [e]);
    if (q) prompt(q, [q]);
  }
  if (myPos && view.phase === "fight" && !m.exitOpen && m.self && !m.self.jailed) {
    const stations = museumStations(spec);
    const held = m.bags.find(b => b.carrier === self);
    function mark(x: number, y: number, z: number, text: string, color: string) {
      const pt = project({ x, y, z });
      if (!pt) return;
      const margin = c.measureText(text).width / 2 + 6;
      if (pt[0] < margin || pt[0] > c.canvas.clientWidth - margin || pt[1] < 14 || pt[1] > c.canvas.clientHeight - 14) return;
      drawPlainName(c, pt[0], pt[1], text, color, labels, overlaps);
    }
    if (held && isCop) {
      const art = spec.artworks[held.art];
      if (!e) mark(art.at[0], art.at[1] + 1.1, art.at[2], "↓ Trả · " + art.title, "#fcd34d");
    }
    if (m.self.role === "thief") {
      if (!m.gate.found) {
        for (const side of [-1, 1]) {
          const x = side * storeX(spec);
          if (myPos.y < 3 && myPos.z > -spec.halfD) {
            mark(x, 3.4, -spec.halfD + 0.1, side < 0 ? "Kho Tây Bắc" : "Kho Đông Bắc", "#ffe7b7");
          }
        }
        searchPlaces(spec).forEach((place, i) => {
          const cabinet = place.kind === "cabinet";
          if (!sameFloor(myPos.y, place.y + 0.65) || Math.hypot(myPos.x-place.x,myPos.z-place.z) > 7 ||
              m.gate.checked[i] === (cabinet ? (1 << DRAWERS) - 1 : 1) || e?.kind === "search") return;
          mark(place.x, place.y + 1.9, place.z, place.name, "#ffe7b7");
        });
      } else if (m.swapped >= m.goal && e?.kind !== "unlockGate") {
        mark(0, 2.9, spec.halfD - 0.2, "↓ Cổng Nam", "#67ffbe");
      }
      const power = stations.power;
      if (myPos.y < 3 && Math.hypot(myPos.x - power.x, myPos.z - power.z) < 14 && e?.kind !== "powerCut") {
        mark(power.x, 2.6, power.z, m.security.cooldown ? "Tủ điện · " + m.security.cooldown + "s" : "⚡ Tủ điện", "#fde68a");
      }
      if (held && !e) {
        for (const drop of stations.drops) {
          const d = Math.round(Math.hypot(drop.x - myPos.x, drop.z - myPos.z));
          mark(drop.x, drop.y + 1.05, drop.z, "↓ " + drop.name + " · " + d + "m", "#67ffbe");
        }
      } else if (!held) {
        for (const id of m.order) {
          if (m.artworks[id].stolen || q?.artwork === id || e?.artwork === id) continue;
          const art = spec.artworks[id];
          if (!sameFloor(myPos.y, art.viewAt[1] + 0.65)) continue;
          mark(art.at[0], art.at[1] + 1.25, art.at[2], "◆ " + art.title, "#ffe486");
        }
      }
    }
    for (const bag of m.bags) {
      if (!bag.at || !sameFloor(myPos.y, bag.at.y) || e?.artwork === bag.art) continue;
      mark(bag.at.x, bag.at.y + 0.75, bag.at.z, "Túi rơi", "#ffd65f");
    }
  }

  // 1. Police UV scan verdicts on paintings
  if (view.phase === "fight" && myPos && isCop) {
    for (const art of spec.artworks) {
      if (art.kind !== "painting") continue;
      const st = m.artworks[art.id];
      const onFloor = sameFloor(myPos.y, art.viewAt[1] + 0.65);
      const dist = Math.hypot(myPos.x - art.at[0], myPos.z - art.at[2]);
      if ((!onFloor || dist > 5.8) && !st.detected) continue;
      const at = project({ x: art.at[0], y: art.at[1] + 1.48, z: art.at[2] });
      if (!at) continue;
      if (st.detected) {
        drawBadge(c, at[0], at[1], `TRANH GIẢ (${st.similarity}%)`, "#881337e8", "#fecdd3", labels, overlaps);
      } else if (st.lit && onFloor && dist < 5.8) {
        drawBadge(c, at[0], at[1], st.stolen ? "TRANH GIẢ" : "TRANH THẬT", st.stolen ? "#7e22cee8" : "#065f46e0", "#ffffff", labels, overlaps);
      }
    }
  }

  // 2. Role markers: Police badges + Simple White Text Teammate Names (NO pill box; hidden from Police!)
  for (const f of view.fighters) {
    if (f.out || !f.b.length || f.id === self) continue;
    const head = readBody(f.b, PART_INDEX.head);
    const isCopFighter = m.police.includes(f.id);
    const at = project({ x: head.x, y: head.y + (isCopFighter ? 0.88 : 0.5), z: head.z });
    if (!at) continue;
    if (isCopFighter) {
      drawBadge(c, at[0], at[1], "Cảnh sát", "#1d4ed8e6", "#ffffff", labels, overlaps);
    } else if (!isCop && m.teammates.includes(f.id)) {
      const name = view.scores.find((p) => p.id === f.id)?.name ?? "Đồng đội";
      const jailed = m.jailed.includes(f.id);
      drawPlainName(c, at[0], at[1], jailed ? `${name} (Bị giam)` : name, jailed ? "#fecaca" : "#ffffff", labels, overlaps);
    }
  }
  for (const npc of m.npcs) {
    if (npc.kind !== "officer" || !npc.b.length) continue;
    const head = readBody(npc.b, PART_INDEX.head);
    const at = project({ x: head.x, y: head.y + 0.88, z: head.z });
    if (at) drawBadge(c, at[0], at[1], "Cảnh sát", "#1d4ed8e6", "#ffffff", labels, overlaps);
  }
}
