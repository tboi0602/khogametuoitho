import { createSnapshotBuffer } from "../../../../core/netcode/snapshot-buffer";
import type { View } from "../../logic/rules";

const blend = (a: number, b: number, t: number) => a + (b - a) * t;
function angle(a: number, b: number, period: number, t: number) {
  const delta = b - a;
  return a + (delta - Math.round(delta / period) * period) * t;
}

// Interpolate only display positions. Aiming, hits and collision stay authoritative.
export function interpolateView(
  previous: View | undefined,
  current: View,
  t: number,
): View {
  if (!previous || current.matchId !== previous.matchId || current.phase !== previous.phase || t >= 1) return current;
  const mix = (a: number, b: number) => blend(a, b, Math.max(0, t));
  const people = <
    T extends { id: string; x: number; z: number; steps: number; turn: number },
  >(
    before: T[],
    after: T[],
  ) =>
    after.map((p, i) => {
      const q = before[i];
      if (!q || q.id !== p.id || Math.hypot(p.x - q.x, p.z - q.z) > 1.5)
        return p;
      return {
        ...p,
        ...("y" in p &&
        "y" in q &&
        typeof p.y === "number" &&
        typeof q.y === "number"
          ? { y: mix(q.y, p.y) }
          : {}),
        x: mix(q.x, p.x),
        steps: mix(q.steps, p.steps),
        z: mix(q.z, p.z),
        turn: angle(q.turn, p.turn, 4, t),
      };
    });
  if (current.phase === "lobby" || (current.phase === "hide" && current.lobby.length))
    return { ...current, lobby: people(previous.lobby, current.lobby) };
  if (current.phase === "hide") {
    return { ...current, dolls: people(previous.dolls, current.dolls) };
  }
  if (current.phase !== "seek") return current;
  const glide = <E extends View["eye"]>(a: E | undefined, b: E): E =>
    !a || a.mapId !== b.mapId || Math.hypot(b.x - a.x, b.z - a.z) > 1.5
      ? b
      : {
          ...b,
          x: mix(a.x, b.x),
          steps: mix(a.steps, b.steps),
          y: mix(a.y, b.y),
          z: mix(a.z, b.z),
          yaw: angle(a.yaw, b.yaw, Math.PI * 2, t),
          facing:
            a.facing !== undefined && b.facing !== undefined
              ? angle(a.facing, b.facing, Math.PI * 2, t)
              : b.facing,
          pitch: mix(a.pitch, b.pitch),
        };
  return {
    ...current,
    eye: glide(previous.seeker === current.seeker ? previous.eye : undefined, current.eye),
    others: current.others.map((o) => ({
      ...o,
      eye: glide(previous.others.find((q) => q.id === o.id)?.eye, o.eye),
    })),
  };
}

/** Other players on a guest screen, drawn from the shared snapshot buffer. */
export function guestFrames() {
  const buffer = createSnapshotBuffer<View>({
    blend: interpolateView, margin: 0, minDelay: 32, maxDelay: 120,
    continuous: (a, b) => a.matchId === b.matchId && a.phase === b.phase,
  });
  let sent = 0, arrived = 0;
  return {
    read: (now: number) => buffer.sample(now) ?? undefined,
    push(next: View, now: number) {
      // While the phase clock runs it times the states better than their arrival does.
      const last = buffer.latest();
      const counted = last ? (last.time - next.time) * 1000 : 0;
      sent = !last ? now : sent + (counted > 0 && counted < 500 ? counted : now - arrived);
      arrived = now;
      buffer.push(next, now, sent);
    },
  };
}
