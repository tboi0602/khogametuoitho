import { flatDist, type MuseumSpec, type Point3 } from "../maps/museum";
import type { Round } from "../round";
import { heldBag } from "./loot";
import { nearStation } from "./mission";
import { clearPath } from "./sight";
import type { MuseumState } from "./state";
import { CAMERA_RANGE, CAMERA_ARC, cameraMounts, sweepYaw, type Mount } from "./cameras";

const DETECTION_TIME = 1.2;
const SCAN_INTERVAL = 0.1;
const OUTAGE = 15;
const RESET_TIME = 25;

export function createSecurity(spec: MuseumSpec) {
  return {
    offUntil: 0, readyAt: 0, nextScan: 0,
    cameras: cameraMounts(spec).map(mount => ({
      mount, exposure: new Map<string, number>(), redUntil: 0,
    })),
    report: null as { at: Point3; room: string; until: number } | null,
  };
}

export function cutPower(m: MuseumState, p: Point3, seconds: number) {
  const sec = m.security;
  if (seconds < sec.readyAt || !nearStation(p, m.stations.power)) return;
  sec.offUntil = seconds + OUTAGE;
  sec.readyAt = sec.offUntil + RESET_TIME;
  for (const camera of sec.cameras) {
    camera.exposure.clear();
    camera.redUntil = 0;
  }
}

export function cameraSees(r: Round, mount: Mount, p: Point3) {
  if (Math.abs(p.y - mount.floor - 0.8) > 1.9) return false;
  const d = flatDist(mount, p);
  if (d > CAMERA_RANGE || d < 0.25) return false;
  const yaw = sweepYaw(mount, r.seconds);
  const dot = (p.x - mount.x) * Math.sin(yaw) + (p.z - mount.z) * Math.cos(yaw);
  if (dot < d * Math.cos(CAMERA_ARC)) return false;
  const chest = { x: p.x, y: p.y + 0.35, z: p.z };
  // The physical plinth is permanent. Its 1.56m display case disappears with the exhibit.
  const m = r.museum!;
  for (const art of m.spec.artworks) {
    if (art.kind !== "artifact" || art.viewAt[1] !== mount.floor || m.artworks[art.id].loot) continue;
    const dx = chest.x - mount.x, dz = chest.z - mount.z;
    const t = ((art.at[0] - mount.x) * dx + (art.at[2] - mount.z) * dz) / (d * d);
    if (t <= 0 || t >= 1) continue;
    const y = mount.y + (chest.y - mount.y) * t;
    if (y < mount.floor + 3 && Math.hypot(mount.x + t * dx - art.at[0], mount.z + t * dz - art.at[2]) < 0.84) return false;
  }
  return clearPath(r.world, mount, chest);
}

/** Check only active thieves, at 10 Hz. Never share which player triggered a camera. */
export function stepSecurity(r: Round, m: MuseumState) {
  const sec = m.security;
  if (r.seconds < sec.offUntil || r.seconds + 1e-6 < sec.nextScan) return;
  sec.nextScan = r.seconds + SCAN_INTERVAL;
  const targets = r.fighters.flatMap(f => {
    const id = f.person.id;
    const st = m.roles.get(id)!;
    if (f.out || f.person.away || st.role !== "thief" || st.jailed ||
        (st.heistStage === "idle" && !heldBag(m, id))) return [];
    return [{ id, p: f.doll.part("pelvis").translation() }];
  });
  for (const cam of sec.cameras) {
    if (cam.redUntil > r.seconds) continue;
    for (const id of cam.exposure.keys()) {
      if (!targets.some(t => t.id === id)) cam.exposure.delete(id);
    }
    for (const { id, p } of targets) {
      if (!cameraSees(r, cam.mount, p)) {
        cam.exposure.delete(id);
        continue;
      }
      const time = (cam.exposure.get(id) ?? 0) + SCAN_INTERVAL;
      cam.exposure.set(id, time);
      if (time + 1e-6 < DETECTION_TIME) continue;
      cam.redUntil = r.seconds + 5;
      cam.exposure.clear();
      const [x, y, z] = m.spec.artworks[cam.mount.id].viewAt;
      sec.report = { at: { x, y, z }, room: cam.mount.room, until: r.seconds + 7 };
      break;
    }
  }
}

export function securityView(m: MuseumState, seconds: number, viewer?: string) {
  const sec = m.security;
  return {
    offline: Math.max(0, Math.ceil(sec.offUntil - seconds)),
    cooldown: Math.max(0, Math.ceil(sec.readyAt - seconds)),
    report: sec.report && seconds < sec.report.until ? sec.report.room : "",
    lights: sec.cameras.map(c => c.redUntil > seconds ? 2 : c.exposure.size ? 1 : 0),
    danger: viewer ? Math.round(100 * Math.max(0, ...sec.cameras.map(c => c.exposure.get(viewer) ?? 0)) / DETECTION_TIME) : 0,
  };
}
