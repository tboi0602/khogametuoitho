import { Vector3, type PerspectiveCamera } from "three";
import type { View } from "../../logic/rules";
import { elevation } from "../../logic/water";

function actionHint(action?: string) {
  if (action === "draw") return " · Kéo cung";
  if (action === "look") return " · Quan sát";
  if (action === "release") return " · Vừa bắn";
  if (action === "door") return " · Cửa";
  return "";
}

// Projects visible teammate (green) and enemy (red) nameplates above the WebGL canvas.
export function nameplates(container: HTMLElement) {
  const point = new Vector3();
  const pool: HTMLSpanElement[] = [];

  function ensure(count: number) {
    while (pool.length < count) {
      const el = document.createElement("span");
      el.hidden = true;
      container.appendChild(el);
      pool.push(el);
    }
  }

  return (
    camera: PerspectiveCamera,
    v: View,
    width: number,
    height: number,
  ) => {
    const items = v.markers ?? [];
    ensure(items.length);
    let used = 0;

    for (const m of items) {
      const target = v.actors[m.actor];
      if (!target?.alive) continue;
      const isHunter = m.actor < v.hunters;
      const headY = isHunter ? 2.28 : target.spirit ? 3.85 : 1.55;
      point
        .set(target.x, elevation(target, v.map) + headY, target.z)
        .applyMatrix4(camera.matrixWorldInverse);
      const behind = point.z >= 0;
      if (!m.clamp) {
        if (behind) continue;
        point.applyMatrix4(camera.projectionMatrix);
        if (Math.abs(point.x) > 1.06 || Math.abs(point.y) > 1.06) continue;
      } else if (behind) {
        const length = Math.max(0.01, Math.hypot(point.x, point.z));
        point.set((point.x / length) * 1.5, -1, 0);
      } else {
        point.applyMatrix4(camera.projectionMatrix);
      }

      const edgeX = Math.min(0.86, 1 - 148 / width);
      const edgeY = Math.max(0.25, Math.min(0.67, 1 - 216 / height));
      const x = m.clamp ? Math.max(-edgeX, Math.min(edgeX, point.x)) : point.x;
      const y = m.clamp ? Math.max(-edgeY, Math.min(edgeY, point.y)) : point.y;
      const angle = !m.clamp
        ? 0
        : behind
          ? Math.atan2(-point.x, 1)
          : point.x !== x || point.y !== y
            ? Math.atan2(x - point.x, y - point.y)
            : 0;

      const el = pool[used++];
      const text =
        isHunter && m.tone === "enemy"
          ? m.name + actionHint(target.action)
          : m.name;
      if (el.textContent !== text) el.textContent = text;
      if (el.dataset.tone !== m.tone) el.dataset.tone = m.tone;
      const clampFlag = m.clamp ? "true" : "false";
      if (el.dataset.clamp !== clampFlag) el.dataset.clamp = clampFlag;
      el.style.transform =
        "translate3d(" +
        ((x + 1) * width) / 2 +
        "px," +
        ((1 - y) * height) / 2 +
        "px,0) translate(-50%,-100%)";
      if (m.clamp) el.style.setProperty("--bearing", angle + "rad");
      el.hidden = false;
    }

    for (let i = used; i < pool.length; i++) {
      pool[i].hidden = true;
    }
  };
}
