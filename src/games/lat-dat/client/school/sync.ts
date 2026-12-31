import { createSnapshotBuffer } from "@/core/netcode/snapshot-buffer";
import { createSendGate } from "@/core/netcode/send-gate";
import { BODY_STRIDE, packRotation, unpackRotation } from "../../logic/snapshot";
import type { Campus, Controls } from "../../logic/solo/hide-seek/movement";
import type { Avatar, CeremonyAvatar, SchoolView, TeacherPose } from "../../logic/solo/hide-seek/view";
import type { PackedSchoolProp } from "../../logic/solo/hide-seek/throwables";

export const controlGate = () =>
  createSendGate<Controls>({
    urgent: (a, b) =>
      a.mx !== b.mx ||
      a.mz !== b.mz ||
      a.jump !== b.jump ||
      a.sprint !== b.sprint ||
      a.crouch !== b.crouch ||
      a.left !== b.left ||
      a.right !== b.right,
    changed: (a, b) => a.yaw !== b.yaw || a.pitch !== b.pitch,
  });

function blendBodies(a: number[], b: number[], t: number): number[] {
  if (a.length !== b.length || a.length === 0) return b;
  const out = new Array<number>(b.length);
  for (let i = 0; i < b.length; i += BODY_STRIDE) {
    out[i] = Math.round(a[i] + (b[i] - a[i]) * t);
    out[i + 1] = Math.round(a[i + 1] + (b[i + 1] - a[i + 1]) * t);
    out[i + 2] = Math.round(a[i + 2] + (b[i + 2] - a[i + 2]) * t);
    const qa = unpackRotation(a[i + 3]);
    const qb = unpackRotation(b[i + 3]);
    const dot = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3];
    const sign = dot < 0 ? -1 : 1;
    const qx = qa[0] + (qb[0] * sign - qa[0]) * t;
    const qy = qa[1] + (qb[1] * sign - qa[1]) * t;
    const qz = qa[2] + (qb[2] * sign - qa[2]) * t;
    const qw = qa[3] + (qb[3] * sign - qa[3]) * t;
    const norm = Math.hypot(qx, qy, qz, qw) || 1;
    out[i + 3] = packRotation(qx / norm, qy / norm, qz / norm, qw / norm);
  }
  return out;
}

function blendAvatar(from: Avatar, to: Avatar, t: number): Avatar {
  const angle = to.yaw - from.yaw;
  return {
    ...to,
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
    pitch: from.pitch + (to.pitch - from.pitch) * t,
    yaw: from.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
    b: blendBodies(from.b, to.b, t),
  };
}

function blendCeremony(from: CeremonyAvatar, to: CeremonyAvatar, t: number): CeremonyAvatar {
  const angle = to.yaw - from.yaw;
  return {
    ...to,
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
    yaw: from.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
    b: blendBodies(from.b, to.b, t),
  };
}

function blendTeacher(from: TeacherPose | undefined, to: TeacherPose | undefined, t: number): TeacherPose | undefined {
  if (!to) return undefined;
  if (!from) return to;
  const angle = to.yaw - from.yaw;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
    yaw: from.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
    wheel: from.wheel + (to.wheel - from.wheel) * t,
    speed: from.speed + (to.speed - from.speed) * t,
    lean: from.lean + (to.lean - from.lean) * t,
  };
}

function blendProp(from: PackedSchoolProp, to: PackedSchoolProp, t: number): PackedSchoolProp {
  const qa = unpackRotation(from.q);
  const qb = unpackRotation(to.q);
  const dot = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3];
  const sign = dot < 0 ? -1 : 1;
  const qx = qa[0] + (qb[0] * sign - qa[0]) * t;
  const qy = qa[1] + (qb[1] * sign - qa[1]) * t;
  const qz = qa[2] + (qb[2] * sign - qa[2]) * t;
  const qw = qa[3] + (qb[3] * sign - qa[3]) * t;
  const norm = Math.hypot(qx, qy, qz, qw) || 1;
  return {
    ...to,
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
    q: packRotation(qx / norm, qy / norm, qz / norm, qw / norm),
  };
}

export function guestSync(space: Campus) {
  const original = space.panels.map((p) => p.open);
  const buffer = createSnapshotBuffer<SchoolView>({
    continuous: (a, b) => a.phase === b.phase && a.round === b.round,
    blend: (a, b, t) => ({
      ...b,
      focus: blendAvatar(a.focus, b.focus, t),
      others: b.others.map((p) => {
        const from = a.others.find((q) => p.id === q.id);
        return from ? blendAvatar(from, p, t) : p;
      }),
      ceremony: b.ceremony.map((m) => {
        const from = a.ceremony.find((q) => m.id === q.id);
        return from ? blendCeremony(from, m, t) : m;
      }),
      props: b.props.map((p) => {
        const from = a.props.find((q) => p.id === q.id);
        return from ? blendProp(from, p, t) : p;
      }),
      teacher: blendTeacher(a.teacher, b.teacher, t),
    }),
  });
  return {
    push(view: SchoolView) {
      const prev = buffer.latest();
      buffer.push(view, performance.now());
      for (const [i] of prev?.panels ?? []) {
        const p = space.panels[i];
        p.open = original[i];
        p.fraction = Number(p.open);
      }
      for (const [i, open, fraction] of view.panels) {
        const p = space.panels[i];
        p.open = open;
        p.fraction = fraction;
      }
    },
    sample(now: number) {
      return buffer.sample(now);
    },
  };
}
