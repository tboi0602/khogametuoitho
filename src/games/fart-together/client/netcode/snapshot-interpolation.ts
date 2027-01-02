import { createSnapshotBuffer } from "@/core/netcode/snapshot-buffer";
import { shortestAngleDelta, wrapAngle } from "../../logic/physics";
import type { FartTogetherView } from "../../logic/types";

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function blendAngle(a: number, b: number, t: number): number {
  return wrapAngle(a + shortestAngleDelta(a, b) * t);
}

function blendView(previous: FartTogetherView, current: FartTogetherView, alpha: number): FartTogetherView {
  if (alpha >= 1) return current;
  const dist = Math.hypot(current.raft.x - previous.raft.x, current.raft.y - previous.raft.y);
  // Large jump (e.g. respawn at checkpoint) -> snap cleanly without interpolating across the river
  if (dist > 260) return current;

  const prevHippos = new Map(previous.hippos.map((h) => [h.playerId, h]));
  return {
    ...current,
    elapsed: lerp(previous.elapsed, current.elapsed, alpha),
    raft: {
      ...current.raft,
      x: lerp(previous.raft.x, current.raft.x, alpha),
      y: lerp(previous.raft.y, current.raft.y, alpha),
      vx: lerp(previous.raft.vx, current.raft.vx, alpha),
      vy: lerp(previous.raft.vy, current.raft.vy, alpha),
      angle: blendAngle(previous.raft.angle, current.raft.angle, alpha),
      squash: lerp(previous.raft.squash, current.raft.squash, alpha),
    },
    hippos: current.hippos.map((h) => {
      const old = prevHippos.get(h.playerId);
      if (!old) return h;
      const localAngle = blendAngle(old.localAngle, h.localAngle, alpha);
      const raftAngle = blendAngle(previous.raft.angle, current.raft.angle, alpha);
      return {
        ...h,
        localAngle,
        worldAngle: wrapAngle(raftAngle + localAngle),
        gas: lerp(old.gas, h.gas, alpha),
        fartPower: lerp(old.fartPower, h.fartPower, alpha),
      };
    }),
    croc:
      current.croc.active && previous.croc.active && current.croc.zoneId === previous.croc.zoneId
        ? {
            ...current.croc,
            x: lerp(previous.croc.x, current.croc.x, alpha),
            y: lerp(previous.croc.y, current.croc.y, alpha),
            angle: blendAngle(previous.croc.angle, current.croc.angle, alpha),
            tailPhase: lerp(previous.croc.tailPhase, current.croc.tailPhase, alpha),
          }
        : current.croc,
  };
}

/**
 * Shared snapshot buffer for guest screens (built on `@/core/netcode/snapshot-buffer`).
 * Since all players drive one shared physics raft, host authority + adaptive interpolation keeps everyone in lockstep.
 */
export function createRaftInterpolator() {
  return createSnapshotBuffer<FartTogetherView>({
    blend: blendView,
    margin: 6,
    minDelay: 24,
    maxDelay: 135,
    continuous: (a, b) => a.matchId === b.matchId && a.phase === b.phase && a.deaths === b.deaths,
  });
}
