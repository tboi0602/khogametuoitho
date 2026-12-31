import * as T from "three";
import type { Look } from "../../../../logic/look";
import { PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { readBody } from "../../../../logic/snapshot";
import { FLAGPOLE_CENTER, FLAG_DEPOSIT_AUTO_RADIUS, SCHOOL_DOLL_SCALE } from "../../../../logic/solo/hide-seek/movement";
import type { Avatar, CeremonyAvatar, SchoolView } from "../../../../logic/solo/hide-seek/view";
import { placeNode } from "../../stage";
import { buildCyclingTeacher } from "../teacher/cycling-teacher";
import { buildDoll, type DollModel } from "./body";
import { attachCeremonyGear, type CeremonyGear } from "./ceremony-props";
import type { DollMesh } from "./doll-mesh";

const INV_SCALE = 1 / SCHOOL_DOLL_SCALE;

function poseRagdoll(
  model: DollModel,
  p: Pick<Avatar, "b"> & { carried?: boolean; stunned?: boolean },
  dt: number,
  shadow: T.Mesh,
) {
  if (p.b.length > 0) {
    model.parts.forEach((part, i) => {
      placeNode(part, p.b, i);
      part.position.multiplyScalar(INV_SCALE);
    });
    const pelvis = readBody(p.b, PART_INDEX.pelvis);
    const shinL = readBody(p.b, PART_INDEX.shinL);
    const shinR = readBody(p.b, PART_INDEX.shinR);
    const feetY = Math.max(0.02, Math.min(shinL.y, shinR.y) - 0.13 * SCHOOL_DOLL_SCALE);
    shadow.visible = !p.carried;
    shadow.position.set(pelvis.x, feetY, pelvis.z);
  }
  model.update(dt, p.stunned ? { stunned: true } : undefined);
}

function sameLook(a: Look, b: Look) {
  return (
    a === b ||
    (a.body === b.body &&
      a.skin === b.skin &&
      a.hair === b.hair &&
      a.style === b.style &&
      a.outfit === b.outfit &&
      a.shirt === b.shirt &&
      a.pants === b.pants &&
      a.hat === b.hat &&
      a.glasses === b.glasses &&
      a.face === b.face &&
      a.nose === b.nose)
  );
}

/**
 * Renders every player, bot, physical Đội Nghi Lễ member, and the cycling teacher
 * in THCS Nguyễn Thái Bình using Lật Đật's real Rapier3D ragdoll skeleton plus
 * the glowing 3D capture/rescue zone ring & sky beacon at the courtyard Flagpole!
 */
export function schoolDolls(scene: T.Scene, mesh: DollMesh) {
  const models = new Map<string, { model: DollModel; shadow: T.Mesh; look: Look; posed: boolean }>();
  const ceremonyModels = new Map<
    string,
    {
      model: DollModel;
      shadow: T.Mesh;
      gear: CeremonyGear;
      posedSleeping: boolean;
      lastRound: number;
      lastX: number;
      lastZ: number;
    }
  >();
  const cyclingTeacher = buildCyclingTeacher();
  cyclingTeacher.group.visible = false;
  scene.add(cyclingTeacher.group);
  const shadowGeo = new T.CircleGeometry(0.38 * SCHOOL_DOLL_SCALE, 20);
  const shadowMat = new T.MeshBasicMaterial({ color: 0x352f22, transparent: true, opacity: 0.24, depthWrite: false });

  // Glowing 3D Flagpole Drop-Off & Rescue Zone Ring (`flagBase` at x=0, z=-5.5)
  const flagRingGeo = new T.RingGeometry(FLAG_DEPOSIT_AUTO_RADIUS - 0.22, FLAG_DEPOSIT_AUTO_RADIUS, 40);
  const flagRingMat = new T.MeshBasicMaterial({
    color: "#fbbf24",
    transparent: true,
    opacity: 0.45,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const flagRing = new T.Mesh(flagRingGeo, flagRingMat);
  flagRing.rotation.x = -Math.PI / 2;
  flagRing.position.set(FLAGPOLE_CENTER.x, 0.055, FLAGPOLE_CENTER.z);
  scene.add(flagRing);

  const beamGeo = new T.CylinderGeometry(1.4, 2.2, 22, 16, 1, true);
  const beamMat = new T.MeshBasicMaterial({
    color: "#fbbf24",
    transparent: true,
    opacity: 0.14,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const beam = new T.Mesh(beamGeo, beamMat);
  beam.position.set(FLAGPOLE_CENTER.x, 11, FLAGPOLE_CENTER.z);
  beam.visible = false;
  scene.add(beam);

  return {
    draw(view: SchoolView, subject: Avatar | null, time: number, dt: number, camPos?: T.Vector3) {
      for (const { model, shadow } of models.values()) {
        model.root.visible = false;
        shadow.visible = false;
      }
      for (const entry of ceremonyModels.values()) {
        entry.model.root.visible = false;
        entry.shadow.visible = false;
        if (!view.ceremony.length) entry.posedSleeping = false;
      }

      if (view.teacher) {
        cyclingTeacher.group.visible = true;
        cyclingTeacher.update(view.teacher, dt);
      } else {
        cyclingTeacher.group.visible = false;
      }

      const carrying = !!view.carryingName;
      const hasCaptives = view.found > 0;
      const pulse = 0.5 + 0.5 * Math.sin(time * (carrying ? 7 : 3));
      flagRing.visible = view.phase === "seek" || view.phase === "hide";
      flagRingMat.color.set(carrying ? "#ff5a1f" : hasCaptives ? "#38bdf8" : "#fbbf24");
      flagRingMat.opacity = carrying ? 0.55 + pulse * 0.35 : hasCaptives ? 0.42 + pulse * 0.25 : 0.26;
      beam.visible = view.phase === "seek" && (carrying || hasCaptives);
      if (beam.visible) {
        beamMat.color.set(carrying ? "#ff6b2b" : "#38bdf8");
        beamMat.opacity = (carrying ? 0.15 : 0.08) + pulse * 0.08;
      }

      const list = subject ? [subject, ...view.others] : view.others;
      for (const p of list) {
        const profile = view.scores.find((s) => s.id === p.id);
        if (!profile || !p.b.length) continue;
        let entry = models.get(p.id);
        if (!entry) {
          const model = buildDoll(profile.look, mesh);
          model.root.scale.setScalar(SCHOOL_DOLL_SCALE);
          model.root.traverse((obj) => {
            obj.castShadow = false;
          });
          const shadow = new T.Mesh(shadowGeo, shadowMat);
          shadow.rotation.x = -Math.PI / 2;
          scene.add(model.root, shadow);
          entry = { model, shadow, look: profile.look, posed: false };
          models.set(p.id, entry);
        } else if (!sameLook(entry.look, profile.look)) {
          entry.model.setLook(profile.look);
          entry.look = profile.look;
        }
        entry.model.root.visible = true;
        // Skip expensive bone updates for distant stationary dolls (> 36m away) once posed!
        if (entry.posed && camPos && !p.moving && !p.carried && p !== subject) {
          const dx = p.x - camPos.x,
            dz = p.z - camPos.z;
          if (dx * dx + dz * dz > 1296) {
            entry.shadow.visible = !p.carried;
            continue;
          }
        }
        poseRagdoll(entry.model, p, dt, entry.shadow);
        entry.posed = true;
      }

      // Render all 13 physical Đội Nghi Lễ members (1 flag, 2 escorts, 5 trumpeters, 5 drummers w/ big bass drum)
      for (const m of view.ceremony as CeremonyAvatar[]) {
        if (!m.b.length) continue;
        let entry = ceremonyModels.get(m.id);
        if (!entry) {
          const model = buildDoll(m.look, mesh, { uniform: "ceremony" });
          model.root.scale.setScalar(SCHOOL_DOLL_SCALE);
          model.root.traverse((obj) => {
            obj.castShadow = false;
          });
          const gear = attachCeremonyGear(model, m.role, !!m.bigDrum);
          const shadow = new T.Mesh(shadowGeo, shadowMat);
          shadow.rotation.x = -Math.PI / 2;
          scene.add(model.root, shadow);
          entry = {
            model,
            shadow,
            gear,
            posedSleeping: false,
            lastRound: -1,
            lastX: NaN,
            lastZ: NaN,
          };
          ceremonyModels.set(m.id, entry);
        }
        entry.model.root.visible = true;
        // Zero-cost skip ONLY after we have already applied the settled sleeping pose for THIS round & position!
        const sameSettledPose =
          !!m.sleeping &&
          entry.posedSleeping &&
          entry.lastRound === view.round &&
          Math.abs(entry.lastX - m.x) < 0.02 &&
          Math.abs(entry.lastZ - m.z) < 0.02;
        if (sameSettledPose) {
          entry.shadow.visible = true;
        } else {
          poseRagdoll(entry.model, m, dt, entry.shadow);
          entry.posedSleeping = !!m.sleeping;
          entry.lastRound = view.round;
          entry.lastX = m.x;
          entry.lastZ = m.z;
        }
        const nearCam = !camPos || (m.x - camPos.x) ** 2 + (m.z - camPos.z) ** 2 < 3600;
        entry.gear.update(time, nearCam);
      }
    },
    dispose() {
      for (const { model, shadow } of models.values()) {
        scene.remove(model.root, shadow);
        model.dispose();
      }
      for (const { model, shadow, gear } of ceremonyModels.values()) {
        gear.dispose();
        scene.remove(model.root, shadow);
        model.dispose();
      }
      scene.remove(cyclingTeacher.group);
      cyclingTeacher.dispose();
      scene.remove(flagRing, beam);
      flagRingGeo.dispose();
      flagRingMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}
