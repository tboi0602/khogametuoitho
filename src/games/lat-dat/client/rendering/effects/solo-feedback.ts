import { dizzyStars } from "./dizzy-stars";
import { lootGuides } from "./loot-guides";
import { museumLabels } from "./museum-labels";
import { orchardBoardInset } from "./orchard-labels";
import { drawPlayerName } from "./player-name";
import { items, kinds } from "../../../logic/solo/items";
import { ENGINE_Z, STORE_Z } from "../../../logic/solo/maps/train";
import type { Arena } from "../../../logic/solo/maps/arena";
import * as T from "three";
import { PART_INDEX } from "../../../logic/ragdoll/anatomy";
import { readBody } from "../../../logic/snapshot";
import type { SoloView } from "../../../logic/solo/snapshot";
import type { HitEffect } from "../../../logic/solo/combat";
import type { V3 } from "../../../logic/math";
import type { ObstacleIndex } from "../obstacle-index";

export function feedback(
  canvas: HTMLCanvasElement, camera: T.PerspectiveCamera, solid: ObstacleIndex, bush: ObstacleIndex,
  moving: T.Object3D, arena: Arena,
) {
  const c = canvas.getContext("2d")!,
    ray = new T.Raycaster();
  const hits: T.Intersection[] = [];
  function blocked() {
    if (solid.blocked(ray) || bush.blocked(ray)) return true;
    hits.length = 0;
    return ray.intersectObject(moving, true, hits).length > 0;
  }
  const guides = lootGuides(arena.drops);
  const health = new Map<string, number>();
  let pops: { effect: HitEffect; age: number }[] = [],
    last = 0,
    round = 0,
    shake = 0;
  const v = new T.Vector3(), delta = new T.Vector3();
  function project(point: V3) {
    v.copy(point).project(camera);
    if (Math.abs(v.z) > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.2) return;
    delta.copy(point).sub(camera.position);
    ray.far = delta.length() - 0.04;
    ray.set(camera.position, delta.normalize());
    if (blocked()) return;
    return [((v.x + 1) * canvas.clientWidth) / 2, ((1 - v.y) * canvas.clientHeight) / 2];
  }
  return (view: SoloView, self: string, dt: number) => {
    if (round !== view.round) {
      round = view.round;
      last = shake = 0;
      pops = [];
      health.clear();
    }
    for (const e of view.hits)
      if (e.key > last) {
        last = e.key;
        pops.push({ effect: e, age: 0 });
        if (e.target === self || e.blast) {
          shake = Math.max(shake, Math.min(0.24, e.kick * (e.blast ? 0.011 : 0.008)));
        }
      }
    shake *= Math.exp(-dt * 16);
    camera.position.x += shake * Math.sin(performance.now() * 0.12);
    camera.position.y += shake * Math.cos(performance.now() * 0.17);
    camera.updateMatrixWorld();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.textAlign = "center";
    c.lineJoin = "round";
    c.font = "bold 14px system-ui";
    // Reserve the same screen space for landmarks, items and player labels.
    const labels: { x: number; y: number; width: number }[] = [];
    const inset = view.orchard ? orchardBoardInset(canvas) : null;
    const overlaps = (x: number, y: number, width: number) =>
      labels.some((p) => Math.abs(p.y - y) < 37 && Math.abs(p.x - x) < (p.width + width) / 2 + 3);
    const me = view.fighters.find((f) => f.id === self && !f.out);
    if (me && view.phase === "fight") {
      const p = readBody(me.b, PART_INDEX.chest);
      for (let i = 0; i < view.racks.length; i++) {
        const [x, y, z] = arena.drops[i].at;
        const k = view.racks[i];
        if (k < 0 || (x - p.x) ** 2 + (y + 1 - p.y) ** 2 + (z - p.z) ** 2 > 36) continue;
        const locked = view.sealed.includes(i);
        const at = project({ x, y: y + (view.map === "coal-express" ? 0.6 : locked ? 2.78 : 1.82), z });
        if (!at) continue;
        const label = items[kinds[k]].name + (locked ? " · F ném vỡ kính" : "");
        const width = c.measureText(label).width + 22;
        if (at[0] < width / 2 || at[0] > canvas.clientWidth - width / 2 || overlaps(at[0], at[1] - 7, width)) continue;
        labels.push({ x: at[0], y: at[1] - 7, width });
        c.fillStyle = "#173341ed";
        c.beginPath();
        c.roundRect(at[0] - width / 2, at[1] - 21, width, 28, 10);
        c.fill();
        c.fillStyle = "#ffda72";
        c.fillText(label, at[0], at[1] - 2);
      }
      if (view.museum) {
        museumLabels(c, view, self, project, labels, overlaps);
      } else if (view.map === "coal-express") {
        const furnace = me.onEngine ? "LÒ THAN · +1" : "TOA ĐẦU";
        for (const [label, z, y] of [[furnace, ENGINE_Z - 0.5, 4.08], ["KHO THAN", STORE_Z, 3.25]] as const) {
          const at = project({ x: 0, y, z });
          if (!at || overlaps(at[0], at[1], 112)) continue;
          labels.push({ x: at[0], y: at[1], width: 112 });
          c.strokeStyle = "#382614";
          c.lineWidth = 4;
          c.strokeText(label, at[0], at[1]);
          c.fillStyle = "#ffe097";
          c.fillText(label, at[0], at[1]);
        }
      } else if (!view.orchard) guides(c, camera, p, view, labels, overlaps);
    }
    const showHealth = view.maxHp > 0;
    const maxWidth = view.orchard ? 124 : 158;
    if (view.orchard) c.font = "bold 12px system-ui";
    for (const f of view.fighters) {
      if (!f.b.length || f.out || ((f.id === self || view.museum) && !f.stunned)) continue;
      const head = readBody(f.b, PART_INDEX.head);
      const coords = project(head);
      if (!coords) continue;
      const [x, headY] = coords;
      const stars = f.stunned ? dizzyStars(c, x, headY, head, project, view.seconds) : null;
      if (f.id === self || view.museum) continue;
      const name = view.scores.find((p) => p.id === f.id)!.name;
      const width = Math.max(showHealth ? 64 : 0, Math.min(maxWidth, c.measureText(name).width)) + 8;
      // Lift adjacent labels in crowded sight lines without moving the characters.
      let labelY = stars === null ? headY - 49 : stars - 38;
      if (stars === null) {
        // Keep the label clear of the moving fuse and timer on close-ups.
        const hasBomb = view.bombTag?.bombs.some((bomb) => bomb.holder === f.id);
        const crown = v.set(head.x, head.y + (hasBomb ? 1.52 : 0.52), head.z).project(camera);
        labelY = Math.min(labelY, (1 - crown.y) * canvas.clientHeight / 2 - (showHealth ? 15 : 5));
      }
      while (labelY > 63 && overlaps(x, labelY, width)) {
        labelY -= 38;
      }
      if (inset && (labelY < 60 || x - width / 2 < inset(labelY))) continue;
      labels.push({ x, y: labelY, width });
      const color = view.orchard
        ? view.orchard.guards.some((k) => k.id === f.id) ? "#85ffe2" : "#ffdd74"
        : "#fff";
      drawPlayerName(c, name, x, labelY, color, maxWidth);
      if (!showHealth) continue;
      const hp = T.MathUtils.damp(health.get(f.id) ?? f.hp, f.hp, 11, dt);
      health.set(f.id, hp);
      c.fillStyle = "#142339aa";
      c.fillRect(x - 32, labelY + 6, 64, 5);
      c.fillStyle = "#ff555d";
      c.fillRect(x - 32, labelY + 6, (64 * hp) / view.maxHp, 5);
    }
    c.strokeStyle = "#49243d";
    c.lineWidth = 4;
    for (const pop of pops) {
      const { effect: e } = pop;
      pop.age += dt;
      const coords = project(e.point);
      if (!coords) continue;
      const [x, y] = coords,
        t = pop.age / 0.68;
      if (e.blast) {
        // Juicy expanding explosion fireball + shockwave ring + flying flame embers.
        const maxR = Math.min(180, 42 + e.blast * 16);
        const ringR = maxR * (0.28 + 0.82 * Math.pow(t, 0.55));
        c.globalAlpha = Math.max(0, 1 - t);
        c.beginPath();
        c.arc(x, y, ringR, 0, Math.PI * 2);
        c.strokeStyle = "#ff8f28";
        c.lineWidth = Math.max(2, 11 * (1 - t));
        c.stroke();
        if (t < 0.45) {
          c.globalAlpha = Math.max(0, 1 - t / 0.45) * 0.75;
          c.fillStyle = "#fff19c";
          c.beginPath();
          c.arc(x, y, ringR * 0.62, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = Math.max(0, 1 - t);
        for (let j = 0; j < 16; j++) {
          const ang = (j * Math.PI) / 8 + 0.2;
          const dist = ringR * (0.65 + (j % 3) * 0.25);
          c.fillStyle = j % 2 ? "#ff5c28" : "#ffe066";
          c.beginPath();
          c.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist + 24 * t * t, Math.max(1.5, 7 * (1 - t)), 0, Math.PI * 2);
          c.fill();
        }
      }
      if (e.amount > 0) {
        c.globalAlpha = Math.max(0, Math.min(1, 3 * (1 - t)));
        c.strokeStyle = "#49243d";
        c.lineWidth = 4;
        c.fillStyle = e.kick >= 6 ? "#ffcc56" : "#fff5ce";
        c.font = "900 " + Math.round(21 + 7 * Math.sin(t * Math.PI)) + "px system-ui";
        const py = y - 30 - 90 * t + 50 * t * t;
        c.strokeText("−" + e.amount, x, py);
        c.fillText("−" + e.amount, x, py);
        for (let j = 0; j < 11; j++) {
          const d = t * (j % 2 ? 48 : 80);
          c.fillRect(x + Math.sin(j * 2.4) * d, y + Math.cos(j * 2.4) * d + 55 * t * t, 5 * (1 - t), 6 * (1 - t));
        }
      }
    }
    c.globalAlpha = 1;
    pops = pops.filter((p) => p.age < 0.68);
  };
}
