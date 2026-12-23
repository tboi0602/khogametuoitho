import { stepProgress } from "./stride";
import { blank } from "./paint/skin";
import type { Motion } from "./movement";

export const lobbySeconds = 10;
export const portalSeconds = 3.4;
export const zoneRadius = 1.55;
export const deckRadius = 7.5;
export const walkRadius = deckRadius - 0.65;
export const gatewayZ = -7.45;
// Hider start slots along the gateway, ordered from the centre outwards.
export const hiderSpawnZ = -4.18;
export const hiderSpawnX = [-0.5, 0.85, 2.2, -1.85, -3.2, 3.55, -4.55, 4.85, -5.85];
export const maxLobbyPlayers = hiderSpawnX.length + 1;
/** The host's settings station on the deck: a solid desk nobody walks through. */
export const lobbyStation = { x: 4.35, z: -1.75, w: 2.28, d: 1.12 };
export const paintStation = { ...lobbyStation, x: -lobbyStation.x };
export const stations = [lobbyStation, paintStation];
export function nearbyStation(p: Pick<Seat, "x" | "z">) {
  const desk = stations.find((s) => Math.hypot(p.x - s.x, p.z - s.z) < 2);
  return desk === paintStation ? "paint" : desk ? "settings" : null;
}
const bodyRadius = 0.36;

export function lobbySeats(players: readonly { id: string; name: string }[]) {
  // Leave room for name tags while keeping ten players on the deck.
  const gap = Math.min(0.85, 6 / Math.max(1, players.length - 1));
  return players.map(({ id, name }, i) => ({
    id,
    name,
    x: (i - (players.length - 1) / 2) * gap,
    z: 2.65,
    pose: 0,
    turn: 2,
    running: false,
    steps: 0,
    skin: blank,
    seq: 0,
  }));
}
export type Seat = ReturnType<typeof lobbySeats>[number];

export function inZone(p: Pick<Seat, "x" | "z">) {
  return p.x * p.x + p.z * p.z <= zoneRadius * zoneRadius;
}

export function hunterCount(players: number, wanted = 1) {
  if (players < 2) return 1;
  return Math.max(1, Math.min(Math.floor(wanted), players - 1));
}

export function chooseHunters(
  seats: Seat[],
  round: number,
  random: () => number,
  count = 1,
) {
  // Volunteers outside the pad keep the rotating turn order; lots fill the rest.
  const order = seats.map((_, i) => seats[(round + i) % seats.length]);
  const picked = order.filter((seat) => !inZone(seat)).slice(0, count);
  const rest = order.filter((seat) => !picked.includes(seat));
  while (picked.length < count && rest.length)
    picked.push(rest.splice(Math.floor(random() * rest.length), 1)[0]);
  return picked.map((seat) => seat.id);
}

// Solid things on the deck: the station desk and the other players.
function blockedInLobby(
  p: Seat,
  x: number,
  z: number,
  others: readonly Seat[],
) {
  if (
    stations.some(
      (s) =>
        Math.abs(x - s.x) < s.w / 2 + bodyRadius &&
        Math.abs(z - s.z) < s.d / 2 + bodyRadius,
    )
  )
    return true;
  return others.some(
    (o) =>
      o !== p &&
      Math.hypot(o.x - x, o.z - z) < bodyRadius * 2 &&
      // Let players who already overlap (fresh seats) walk apart.
      Math.hypot(o.x - x, o.z - z) < Math.hypot(o.x - p.x, o.z - p.z),
  );
}
export function moveInLobby(
  p: Seat,
  input: Motion | undefined,
  dt: number,
  others: readonly Seat[] = [],
) {
  p.running = false;
  if (!input) return;
  const step = Math.min(dt, input.ttl);
  input.ttl -= dt;
  if (step <= 0 || (!input.dx && !input.dz)) return;
  p.running = input.run;
  const distance = step * (input.run ? 4.65 : 2.85);
  p.turn = (Math.atan2(input.dx, input.dz) * 2) / Math.PI;
  const x = p.x + input.dx * distance,
    z = p.z + input.dz * distance;
  // Slide along obstacles: try the full step, then each axis on its own.
  const start = { x: p.x, z: p.z };
  for (const [nx, nz] of [
    [x, z],
    [x, p.z],
    [p.x, z],
  ]) {
    const scale = Math.max(1, Math.hypot(nx, nz) / walkRadius);
    if (blockedInLobby(p, nx / scale, nz / scale, others)) continue;
    p.x = nx / scale;
    p.z = nz / scale;
    break;
  }
  p.steps += stepProgress(p.x - start.x, p.z - start.z, p.running);
}
