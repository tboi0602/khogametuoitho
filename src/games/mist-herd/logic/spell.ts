import { elevation } from "./water";
import type { State } from "./rules";
import { firstContact, maxMarks } from "./contacts";

export type Flight = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  age: number;
  id: number;
};
export function advanceSpell(s: State, dt: number, h: State["actors"][number]) {
  if (h.input.use && !h.cool && !h.flight) {
    h.cool = 1.15;
    s.shot++;
    h.stats.shots++;
    h.casting = 0.35;
    h.flight = {
      x: h.x,
      y: 1.53 + elevation(h, s.map),
      z: h.z,
      yaw: h.input.yaw,
      pitch: h.input.pitch ?? -0.045,
      age: 0,
      id: s.shot,
    };
  }
  const f = h.flight;
  if (!f) return;
  const { x, y, z, contact: seen } = firstContact(s, f, dt * 25);
  f.age += dt;
  Object.assign(f, { x, y, z });
  if (!seen && Math.max(Math.abs(x), Math.abs(z)) < 54 && y < 12) return;
  h.flight = null;
  s.flash = 0.85;
  if (!seen || typeof seen === "string") {
    if (seen && seen !== "ground") {
      s.marks.push({
        x,
        y,
        z,
        yaw: f.yaw,
        pitch: f.pitch,
        id: f.id,
        surface: seen,
        open: s.open,
      });
      if (s.marks.length > maxMarks) s.marks.shift();
      s.feedback = seen === "rock" ? "Bị đá chặn!" : "Mũi tên ghim vào gỗ!";
    } else s.feedback = "Trượt rồi!";
    return;
  }
  s.hit++;
  seen.alive = false;
  seen.stats.cause = "shot";
  if (seen.target) {
    h.stats.catches++;
    const gained = s.sanity < 3;
    s.sanity = Math.min(3, s.sanity + 1);
    s.feedback = gained ? "Đã bắt hươu giả! +1 tỉnh táo" : "Đã bắt hươu giả!";
  } else {
    h.stats.wrongShots++;
    s.sanity = Math.max(0, s.sanity - 1);
    s.feedback = "Hươu rừng! −1 tỉnh táo";
  }
}
