import { elevation } from "../../logic/water";
import { Vector3, type PerspectiveCamera } from "three";
import type { View } from "../../logic/rules";

export function showHunter(v: View) {
  const me = v.actors[v.me];
  return (
    !v.hunter &&
    !!me?.alive &&
    !me.spirit &&
    !v.night &&
    v.actors[v.focus].alive
  );
}

// The label lives above the WebGL canvas, so scenery never masks it.
export function hunterMarker(label: HTMLElement) {
  const point = new Vector3();
  return (
    camera: PerspectiveCamera,
    v: View,
    width: number,
    height: number,
  ) => {
    if (!showHunter(v)) {
      label.hidden = true;
      return;
    }
    const hunter = v.actors[v.focus];
    const text =
      hunter.action === "draw"
        ? "Đang kéo cung"
        : hunter.action === "look"
          ? "Đang quan sát"
          : hunter.action === "release"
            ? "Vừa bắn"
            : hunter.action === "door"
              ? "Đang mở / đóng cửa"
              : "Thợ săn";
    if (label.textContent !== text) label.textContent = text;
    point
      .set(hunter.x, elevation(hunter, v.map) + 2.24, hunter.z)
      .applyMatrix4(camera.matrixWorldInverse);
    const behind = point.z >= 0;
    if (behind) {
      const length = Math.max(0.01, Math.hypot(point.x, point.z));
      point.set((point.x / length) * 1.5, -1, 0);
    } else point.applyMatrix4(camera.projectionMatrix);
    const edgeX = Math.min(0.86, 1 - 148 / width);
    const edgeY = Math.max(0.25, Math.min(0.67, 1 - 216 / height));
    const x = Math.max(-edgeX, Math.min(edgeX, point.x));
    const y = Math.max(-edgeY, Math.min(edgeY, point.y));
    const angle = behind
      ? Math.atan2(-point.x, 1)
      : point.x !== x || point.y !== y
        ? Math.atan2(x - point.x, y - point.y)
        : 0;
    label.style.transform =
      "translate3d(" +
      ((x + 1) * width) / 2 +
      "px," +
      ((1 - y) * height) / 2 +
      "px,0) translate(-50%,-100%)";
    label.style.setProperty("--bearing", angle + "rad");
    label.hidden = false;
  };
}
