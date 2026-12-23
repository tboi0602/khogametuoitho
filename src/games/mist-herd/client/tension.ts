import type { View } from "../logic/rules";

export type TensionState = {
  danger: number;
  starving: number;
  beatSeconds: number;
};

const CALM: TensionState = { danger: 0, starving: 0, beatSeconds: 1.05 };

function ramp(distSq: number, far: number, near: number): number {
  const farSq = far * far;
  if (distSq >= farSq) return 0;
  const d = Math.sqrt(distSq);
  return Math.max(0, Math.min(1, (far - d) / (far - near)));
}

// Pure, zero-allocation tension calculation from public View data only.
// Hunters during daytime always get 0 danger so hidden deer positions never leak.
export function computeTension(v: View): TensionState {
  const me = v.actors[v.me];
  if (!me?.alive || v.winner || v.change || v.hide > 0) return CALM;

  let danger = 0;
  let starving = 0;

  if (!v.hunter && !v.night) {
    let bestSq = Infinity;
    for (let i = 0; i < v.hunters; i++) {
      const h = v.actors[i];
      if (!h?.alive) continue;
      const dx = h.x - me.x;
      const dz = h.z - me.z;
      const sq = dx * dx + dz * dz;
      if (sq < bestSq) bestSq = sq;
    }
    danger = ramp(bestSq, 13, 4);
    if (v.food < 30) starving = Math.max(0, Math.min(1, (30 - v.food) / 30));
  } else if (v.hunter && v.night) {
    let bestSq = Infinity;
    for (let i = v.hunters; i < v.actors.length; i++) {
      const d = v.actors[i];
      if (!d?.alive || !d.spirit) continue;
      const dx = d.x - me.x;
      const dz = d.z - me.z;
      const sq = dx * dx + dz * dz;
      if (sq < bestSq) bestSq = sq;
    }
    danger = ramp(bestSq, 15, 4.5);
  } else if (!v.hunter && v.night) {
    if (v.inReach) {
      danger = 1;
    } else {
      let bestSq = Infinity;
      for (let i = 0; i < v.hunters; i++) {
        const h = v.actors[i];
        if (!h?.alive) continue;
        const dx = h.x - me.x;
        const dz = h.z - me.z;
        const sq = dx * dx + dz * dz;
        if (sq < bestSq) bestSq = sq;
      }
      danger = ramp(bestSq, 6.5, 2.35);
    }
  }

  return {
    danger,
    starving,
    beatSeconds: +(1.05 - danger * 0.69).toFixed(3),
  };
}
