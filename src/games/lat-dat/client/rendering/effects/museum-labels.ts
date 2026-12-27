import { PART_INDEX } from "../../../logic/ragdoll/anatomy";
import { readBody } from "../../../logic/snapshot";
import type { V3 } from "../../../logic/math";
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
      } else if (m.self?.uvOn && onFloor && dist < 5.8) {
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

  // 3. Strict 3D keycap prompts ONLY on objects that are genuinely interactable right now!
  const { q, e } = museumInteractions(view, self);
  if (q && e && q.artwork !== undefined && q.artwork === e.artwork) {
    const at = project({ x: q.at[0], y: q.at[1], z: q.at[2] });
    if (at) drawKeyPrompt(c, at[0], at[1], [q, e], labels, overlaps);
    return;
  }
  if (q) {
    const at = project({ x: q.at[0], y: q.at[1], z: q.at[2] });
    if (at) drawKeyPrompt(c, at[0], at[1], [q], labels, overlaps);
  }
  if (e) {
    const at = project({ x: e.at[0], y: e.at[1], z: e.at[2] });
    if (at) drawKeyPrompt(c, at[0], at[1], [e], labels, overlaps);
  }
}
