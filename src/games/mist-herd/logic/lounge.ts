import { consolePosition, loungeFree } from "./lounge-world";
export { consolePosition } from "./lounge-world";
export type LoungeInput = {
  yaw: number;
  pitch: number;
  forward: number;
  side: number;
  run: boolean;
  jump: boolean;
  dash: boolean;
  call: boolean;
  use: boolean;
  draw: boolean;
  aim: boolean;
  role: "hunter" | "deer";
};
export const idleLoungeInput: LoungeInput = {
  yaw: 0,
  pitch: 0,
  forward: 0,
  side: 0,
  run: false,
  jump: false,
  dash: false,
  call: false,
  use: false,
  draw: false,
  aim: false,
  role: "deer",
};
export type LoungeActor = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  role: "hunter" | "deer";
  moving: boolean;
  running: boolean;
  jump: number;
  dash: number;
  dashYaw: number;
  call: number;
  action: "idle" | "draw" | "look" | "release";
  cool: number;
  shot: number;
  eating: boolean;
};
export function spawnLoungeActor(id: string, i: number): LoungeActor {
  return {
    id,
    x: ((i % 5) - 2) * 1.5,
    z: 5 + Math.floor(i / 5) * 1.6,
    yaw: 0,
    pitch: 0,
    role: "deer",
    moving: false,
    running: false,
    jump: 0,
    dash: 0,
    dashYaw: 0,
    call: 0,
    action: "idle",
    cool: 0,
    shot: 0,
    eating: false,
  };
}
export function nearConsole(p: { x: number; z: number }) {
  return Math.hypot(p.x - consolePosition.x, p.z - consolePosition.z) < 2.6;
}
export function parseLoungeInput(raw: unknown): LoungeInput | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as LoungeInput;
  if (
    ![p.yaw, p.pitch, p.forward, p.side].every(Number.isFinite) ||
    Math.abs(p.yaw) > 100 ||
    Math.abs(p.pitch) > 1.3 ||
    Math.abs(p.forward) > 1 ||
    Math.abs(p.side) > 1 ||
    !["hunter", "deer"].includes(p.role) ||
    ![p.run, p.jump, p.dash, p.call, p.use, p.draw, p.aim].every(
      (v) => typeof v === "boolean",
    )
  )
    return null;
  return { ...p };
}
export function stepLoungeActor(p: LoungeActor, u: LoungeInput, dt: number) {
  if (p.role !== u.role) {
    p.role = u.role;
    p.jump = p.dash = p.call = p.cool = 0;
    p.action = "idle";
  }
  p.yaw = u.yaw;
  p.pitch = u.pitch;
  p.jump = Math.max(0, p.jump - dt);
  p.dash = Math.max(0, p.dash - dt);
  p.call = Math.max(0, p.call - dt);
  p.cool = Math.max(0, p.cool - dt);
  if (p.role === "deer") {
    if (u.jump && !p.jump) p.jump = 0.95;
    if (u.dash && !p.dash) {
      p.dash = 7;
      p.dashYaw = u.yaw + Math.atan2(u.side, u.forward);
      p.jump = 0.95;
    }
    if (u.call && !p.call) p.call = 3;
    p.eating = u.use && !u.run && p.jump <= 0.25;
    p.action = "idle";
  } else {
    p.eating = false;
    if (u.use && !p.cool) {
      p.cool = 1.15;
      p.shot++;
    }
    p.action =
      p.cool > 0.8
        ? "release"
        : u.aim
          ? "look"
          : u.draw && !p.cool
            ? "draw"
            : "idle";
  }
  p.moving = !!(u.forward || u.side);
  p.running = p.moving && u.run;
  const speed = p.role === "hunter" ? (u.run ? 5 : 3) : u.run ? 6 : 2.1;
  const boost = p.role === "deer" && p.dash > 6.68;
  const yaw = boost ? p.dashYaw : u.yaw + Math.atan2(u.side, u.forward);
  const distance =
    (boost ? 15 : speed * Math.min(1, Math.hypot(u.side, u.forward))) * dt;
  const x = p.x + Math.sin(yaw) * distance,
    z = p.z - Math.cos(yaw) * distance;
  if (loungeFree(x, p.z)) p.x = x;
  if (loungeFree(p.x, z)) p.z = z;
}
