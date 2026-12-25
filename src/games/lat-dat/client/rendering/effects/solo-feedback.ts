import { armories } from "../../../logic/solo/maps/armory";
import { items, kinds } from "../../../logic/solo/items";
import type { Arena } from "../../../logic/solo/maps/arena";
import * as T from "three";
import { PART_INDEX } from "../../../logic/ragdoll/anatomy";
import { readBody } from "../../../logic/snapshot";
import type { SoloView } from "../../../logic/solo/snapshot";
import type { HitEffect } from "../../../logic/solo/combat";
import type { V3 } from "../../../logic/math";

export function feedback(canvas: HTMLCanvasElement, camera: T.PerspectiveCamera, blockers: T.Object3D[], arena: Arena) {
  const c = canvas.getContext("2d")!,
    ray = new T.Raycaster();
  // Static map cells can be rejected before checking individual triangles.
  const cells = blockers.map((mesh) => ({
    mesh,
    box: mesh instanceof T.Mesh ? new T.Box3().setFromObject(mesh) : null,
  }));
  const hit = new T.Vector3();
  const hits: T.Intersection[] = [];
  function blocked() {
    for (const { mesh, box } of cells) {
      if (
        box &&
        !box.containsPoint(camera.position) &&
        (!ray.ray.intersectBox(box, hit) || hit.distanceTo(camera.position) > ray.far)
      )
        continue;
      hits.length = 0;
      ray.intersectObject(mesh, true, hits);
      if (hits.length) return true;
    }
    return false;
  }
  const health = new Map<string, number>();
  let pops: { effect: HitEffect; age: number }[] = [],
    last = 0,
    round = 0,
    shake = 0;
  function project(point: V3) {
    const v = new T.Vector3(point.x, point.y, point.z);
    const delta = v.clone().sub(camera.position);
    ray.far = delta.length() - 0.04;
    ray.set(camera.position, delta.normalize());
    v.project(camera);
    if (Math.abs(v.z) > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.2 || blocked()) return;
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
        if (e.target === self) shake = e.kick * 0.008;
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
    const overlaps = (x: number, y: number, width: number) =>
      labels.some((p) => Math.abs(p.y - y) < 37 && Math.abs(p.x - x) < (p.width + width) / 2 + 3);
    const me = view.fighters.find((f) => f.id === self && !f.out);
    if (me && view.phase === "fight") {
      const p = readBody(me.b, PART_INDEX.chest);
      const dist = Math.hypot(p.x, p.z);
      if (dist > 10 && view.racks.some((index) => index >= 0)) {
        const marker = new T.Vector3(0, 5.45, 0).project(camera);
        const text = armories[arena.id].name + " · " + Math.round(dist) + " m";
        const width = c.measureText(text).width + 24;
        const left = Math.min(
          canvas.clientWidth - width / 2 - 10,
          Math.max(width / 2 + 10, ((marker.x + 1) * canvas.clientWidth) / 2),
        );
        const top = Math.max(44, ((1 - marker.y) * canvas.clientHeight) / 2);
        if (Math.abs(marker.z) <= 1 && Math.abs(marker.x) < 1 && top < canvas.clientHeight - 60) {
          labels.push({ x: left, y: top - 11, width });
          c.fillStyle = "#182e45e8";
          c.beginPath();
          c.roundRect(left - width / 2, top - 27, width, 28, 9);
          c.fill();
          c.fillStyle = "#ffda72";
          c.fillText(text, left, top - 8);
          c.beginPath();
          c.moveTo(left - 6, top + 5);
          c.lineTo(left + 6, top + 5);
          c.lineTo(left, top + 12);
          c.fill();
        }
      }
      for (let i = 0; i < view.racks.length; i++) {
        const [x, y, z] = arena.drops[i].at;
        const k = view.racks[i];
        if (k < 0 || (x - p.x) ** 2 + (y + 1 - p.y) ** 2 + (z - p.z) ** 2 > 36) continue;
        const locked = view.sealed.includes(i);
        const at = project({ x, y: y + (locked ? 2.78 : 1.82), z });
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
    }
    for (const f of view.fighters) {
      if (f.out || f.id === self) continue;
      const hp = T.MathUtils.damp(health.get(f.id) ?? f.hp, f.hp, 11, dt);
      health.set(f.id, hp);
      const coords = project(readBody(f.b, PART_INDEX.head));
      if (!coords) continue;
      const [x, headY] = coords,
        name = view.scores.find((p) => p.id === f.id)!.name;
      const width = Math.max(76, Math.min(170, c.measureText(name).width + 18));
      // Lift adjacent labels in crowded sight lines without moving the characters.
      let y = headY;
      while (y > 112 && overlaps(x, y - 49, width)) {
        y -= 38;
      }
      labels.push({ x, y: y - 49, width });
      c.fillStyle = "#142339dc";
      c.beginPath();
      c.roundRect(x - width / 2, y - 66, width, 34, 10);
      c.fill();
      c.fillStyle = "white";
      c.fillText(name, x, y - 49, width - 12);
      c.fillStyle = "#ffffff44";
      c.fillRect(x - 32, y - 43, 64, 5);
      c.fillStyle = hp > view.maxHp * 0.35 ? "#76ebbc" : "#ff7e63";
      c.fillRect(x - 32, y - 43, (64 * hp) / view.maxHp, 5);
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
      c.globalAlpha = Math.max(0, Math.min(1, 3 * (1 - t)));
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
    c.globalAlpha = 1;
    pops = pops.filter((p) => p.age < 0.68);
  };
}
