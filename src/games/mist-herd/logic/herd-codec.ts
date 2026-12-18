import type { View } from "./rules";

// Compact the repeated deer records only. Hunter gestures and private
// per-player fields stay separate and are never shared across clients.
export const herdCodec = {
  id: "mist-herd-2",
  encode(v: View) {
    const actors = v.actors.slice(0, v.hunters);
    const herd = v.actors
      .slice(v.hunters)
      .map((a) => [
        Math.round(a.x * 100),
        Math.round(a.z * 100),
        Math.round(a.yaw * 1000),
        +a.alive |
          (+a.moving << 1) |
          (+a.running << 2) |
          (+a.eating << 3) |
          (+a.strike << 4) |
          (+a.calling << 5) |
          (+a.spirit << 6) |
          (+!!a.hungry << 7),
        a.jump,
        a.boost,
        Math.round((a.pitch ?? 0) * 100),
      ]);
    return { ...v, actors, herd };
  },
  decode(raw: unknown): View | null {
    if (!raw || typeof raw !== "object") return null;
    const { herd, ...v } = raw as View & { herd: number[][] };
    if (
      !Array.isArray(herd) ||
      herd.length > 109 ||
      !Array.isArray(v.actors) ||
      !Number.isInteger(v.hunters) ||
      v.hunters < 1 ||
      v.hunters > 9 ||
      v.actors.length !== v.hunters ||
      !v.actors[v.focus] ||
      !Number.isInteger(v.me) ||
      v.me < 0 ||
      v.me >= v.hunters + herd.length
    )
      return null;
    const actors = v.actors.slice();
    for (const row of herd) {
      if (
        !Array.isArray(row) ||
        (row.length !== 6 && row.length !== 7) ||
        !row.every(Number.isFinite)
      )
        return null;
      const [x, z, yaw, flags, jump, boost, pitch = 0] = row;
      actors.push({
        x: x / 100,
        z: z / 100,
        yaw: yaw / 1000,
        pitch: pitch / 100,
        alive: !!(flags & 1),
        moving: !!(flags & 2),
        running: !!(flags & 4),
        eating: !!(flags & 8),
        strike: !!(flags & 16),
        calling: !!(flags & 32),
        spirit: !!(flags & 64),
        hungry: !!(flags & 128),
        jump,
        boost,
      });
    }
    return { ...v, actors };
  },
};
