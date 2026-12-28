import { DRAWERS, nearestSearch, nearMainGate, searchPlaces } from "../maps/museum-storage";
import type { MuseumSpec } from "../maps/museum";
import type { Fighter, Round } from "../round";
import { deliveredCount } from "./loot";
import { clearPath } from "./sight";
import type { MuseumState } from "./state";

export function hideGateKey(spec: MuseumSpec, random: () => number) {
  const places = searchPlaces(spec);
  const index = Math.floor(random() * places.length);
  const drawer = places[index].kind === "cabinet" ? Math.floor(random() * DRAWERS) : 0;
  return {
    index, drawer, found: false, foundAt: -10,
    checked: places.map(() => 0),
    open: places.map(() => 0),
  };
}

export function gateAction(r: Round, m: MuseumState, f: Fighter, type: "nextDrawer" | "search" | "unlockGate") {
  const actor = m.roles.get(f.person.id);
  if (actor?.role !== "thief" || actor.jailed || actor.heistStage !== "idle" || actor.seatId >= 0 ||
      m.escapePhase !== "none" || m.exitOpen) return;
  const p = f.doll.part("pelvis").translation();
  const key = m.gateKey;
  if (type === "unlockGate") {
    if (key.found && deliveredCount(m) >= m.goal && nearMainGate(m.spec, p)) {
      m.exitOpen = true;
      m.event = { text: "Cổng Nam đã mở · Chạy ra xe tải!", time: r.seconds, alert: true };
    }
    return;
  }
  const index = nearestSearch(m.spec, p);
  const place = searchPlaces(m.spec)[index];
  if (!place) return;
  const cabinet = place.kind === "cabinet";
  const point = { x: place.x, y: place.y + 1.25, z: place.z + (cabinet ? 0.1 : 0) };
  if (!clearPath(r.world, f.doll.part("chest").translation(), point)) return;
  if (type === "nextDrawer") {
    if (cabinet) actor.drawer = (actor.drawer + 1) % DRAWERS;
    return;
  }
  const drawer = cabinet ? actor.drawer : 0;
  const bit = 1 << drawer;
  if (cabinet) {
    key.open[index] ^= bit;
    if (!(key.open[index] & bit)) return;
  }
  key.checked[index] |= bit;
  if (!key.found && index === key.index && drawer === key.drawer) {
    key.found = true;
    key.foundAt = r.seconds;
  }
}

export function gateView(m: MuseumState, seconds: number, thief: boolean) {
  const k = m.gateKey;
  const clue = thief && !k.found && (seconds >= m.duration / 2 || deliveredCount(m) >= m.goal);
  return {
    found: thief && k.found,
    clue: clue ? searchPlaces(m.spec)[k.index].room : "",
    reveal: thief && k.found && seconds - k.foundAt < 2 ? { index: k.index, drawer: k.drawer } : null,
    checked: thief ? [...k.checked] : [],
    open: [...k.open],
  };
}
