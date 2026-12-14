import { stepProgress } from "./stride";
import type { Motion } from "./movement";

export const lobbySeconds = 10;
export const portalSeconds = 3.4;
export const zoneRadius = 1.55;
export const gatewayZ = -4.25;

export function lobbySeats(players: readonly { id: string }[]) {
  return players.map(({ id }, i) => ({
    id,
    x: (i - (players.length - 1) / 2) * 0.54,
    z: 2.65,
    turn: 2,
    running: false,
    steps: 0,
  }));
}
export type Seat = ReturnType<typeof lobbySeats>[number];

export function inZone(p: Pick<Seat, "x" | "z">) {
  return p.x * p.x + p.z * p.z <= zoneRadius * zoneRadius;
}

export function chooseHunter(
  seats: Seat[],
  round: number,
  random: () => number,
) {
  // Keep the existing turn order among volunteers. Only the host draws lots.
  for (let i = 0; i < seats.length; i++) {
    const seat = seats[(round + i) % seats.length];
    if (!inZone(seat)) return seat.id;
  }
  return seats[Math.floor(random() * seats.length)].id;
}

export function moveInLobby(p: Seat, input: Motion | undefined, dt: number) {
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
  const scale = Math.max(1, Math.hypot(x, z) / 3.55);
  p.steps += stepProgress(x / scale - p.x, z / scale - p.z, p.running);
  p.x = x / scale;
  p.z = z / scale;
}
