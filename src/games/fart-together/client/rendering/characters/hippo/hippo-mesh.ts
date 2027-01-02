import * as T from "three";
import type { FartTogetherView, HippoSkinId } from "../../../../logic/types";
import { clayMaterial } from "../../clay-material";
import { WORLD_SCALE } from "../../lighting";
import { createHippoAccessory, type HippoAccessoryRig } from "./accessories";
import { hippoPalette } from "./palette";

type ViewHippo = FartTogetherView["hippos"][number];

type SingleHippo3D = {
  root: T.Group;
  bodyGroup: T.Group;
  headGroup: T.Group;
  rightPaw: T.Mesh;
  leftFoot: T.Mesh;
  rightFoot: T.Mesh;
  tail: T.Group;
  plumeGroup: T.Group;
  plumePuffs: T.Mesh[];
  plumeMat: T.MeshLambertMaterial;
  localRing: T.Mesh;
  blushL: T.Mesh;
  blushR: T.Mesh;
  eyeL: T.Mesh;
  eyeR: T.Mesh;
  tuskL: T.Mesh;
  tuskR: T.Mesh;
  accessory: HippoAccessoryRig;
  dispose(): void;
};

function createSingleHippo3D(skin: HippoSkinId, seat: number): SingleHippo3D {
  const p = hippoPalette(skin);
  const root = new T.Group();
  const bodyGroup = new T.Group();
  const headGroup = new T.Group();
  bodyGroup.add(headGroup);
  root.add(bodyGroup);

  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const bodyMat = clayMaterial({ color: p.body, roughness: 0.6 }, 0.22, true);
  const bellyMat = clayMaterial({ color: p.snout, roughness: 0.66 }, 0.16, true);
  const snoutMat = clayMaterial({ color: p.snout, roughness: 0.62 }, 0.18, true);
  const earInnerMat = clayMaterial({ color: p.earInner, roughness: 0.7 }, 0.14);
  const darkMat = clayMaterial({ color: p.outline, roughness: 0.32 }, 0.08);
  const whiteMat = clayMaterial({ color: "#ffffff", roughness: 0.22 }, 0.16);
  const blushMat = new T.MeshBasicMaterial({ color: "#ff4f81", transparent: true, opacity: 0.0 });
  const plumeMat = new T.MeshLambertMaterial({
    color: "#9ee637",
    emissive: "#b8f556",
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const plumeCoreMat = new T.MeshBasicMaterial({
    color: "#f4ffd1",
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const localRingMat = new T.MeshBasicMaterial({ color: "#ffe183", transparent: true, opacity: 0.78, depthWrite: false });
  mats.push(bodyMat, bellyMat, snoutMat, earInnerMat, darkMat, whiteMat, blushMat, plumeMat, plumeCoreMat, localRingMat);

  // Chubby sculpted clay torso (+X inward toward raft center, -X outward rump)
  const torsoGeo = new T.SphereGeometry(0.58, 22, 16);
  geos.push(torsoGeo);
  const torso = new T.Mesh(torsoGeo, bodyMat);
  torso.scale.set(1.2, 0.96, 1.12);
  torso.position.set(-0.08, 0.56, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Soft cream/pastel belly patch
  const bellyGeo = new T.SphereGeometry(0.46, 16, 12);
  geos.push(bellyGeo);
  const belly = new T.Mesh(bellyGeo, bellyMat);
  belly.scale.set(0.95, 0.82, 0.9);
  belly.position.set(0.08, 0.44, 0);
  bodyGroup.add(belly);

  // Plump rounded hippo rump + cute sculpted wagging tail with tuft
  const rumpGeo = new T.SphereGeometry(0.45, 16, 12);
  geos.push(rumpGeo);
  const rump = new T.Mesh(rumpGeo, bodyMat);
  rump.scale.set(0.98, 0.94, 1.16);
  rump.position.set(-0.5, 0.54, 0);
  rump.castShadow = true;
  bodyGroup.add(rump);

  const tail = new T.Group();
  tail.position.set(-0.88, 0.6, 0);
  const tailGeo = new T.ConeGeometry(0.085, 0.32, 8);
  tailGeo.rotateZ(Math.PI / 2);
  const tuftGeo = new T.SphereGeometry(0.09, 8, 6);
  geos.push(tailGeo, tuftGeo);
  const tailStem = new T.Mesh(tailGeo, bodyMat);
  tailStem.position.set(-0.12, 0, 0);
  const tailTuft = new T.Mesh(tuftGeo, earInnerMat);
  tailTuft.position.set(-0.28, 0.02, 0);
  tail.add(tailStem, tailTuft);
  bodyGroup.add(tail);

  // Expressive head + big rounded hippo snout + nostrils + glossy eyes with white catchlights
  const headGeo = new T.SphereGeometry(0.46, 22, 16);
  geos.push(headGeo);
  const head = new T.Mesh(headGeo, bodyMat);
  head.position.set(0.36, 0.9, 0);
  head.castShadow = true;
  headGroup.add(head);

  const snoutGeo = new T.SphereGeometry(0.36, 18, 14);
  geos.push(snoutGeo);
  const snout = new T.Mesh(snoutGeo, snoutMat);
  snout.scale.set(0.98, 0.82, 1.28);
  snout.position.set(0.67, 0.81, 0);
  snout.castShadow = true;
  headGroup.add(snout);

  // Cute tiny white hippo buck-teeth that pop out when straining/farting
  const tuskGeo = new T.BoxGeometry(0.095, 0.13, 0.09);
  geos.push(tuskGeo);
  const tuskL = new T.Mesh(tuskGeo, whiteMat);
  tuskL.position.set(0.88, 0.63, -0.17);
  const tuskR = new T.Mesh(tuskGeo, whiteMat);
  tuskR.position.set(0.88, 0.63, 0.17);
  tuskL.visible = false;
  tuskR.visible = false;
  headGroup.add(tuskL, tuskR);

  const nostrilGeo = new T.SphereGeometry(0.062, 8, 6);
  geos.push(nostrilGeo);
  for (const nz of [-0.155, 0.155]) {
    const n = new T.Mesh(nostrilGeo, darkMat);
    n.position.set(0.95, 0.88, nz);
    headGroup.add(n);
  }

  const earGeo = new T.SphereGeometry(0.15, 14, 10);
  const earInGeo = new T.SphereGeometry(0.085, 8, 6);
  geos.push(earGeo, earInGeo);
  for (const ez of [-0.3, 0.3]) {
    const ear = new T.Mesh(earGeo, bodyMat);
    ear.position.set(0.24, 1.27, ez);
    ear.castShadow = true;
    const earIn = new T.Mesh(earInGeo, earInnerMat);
    earIn.position.set(0.31, 1.27, ez);
    headGroup.add(ear, earIn);
  }

  const eyeWhiteGeo = new T.SphereGeometry(0.135, 14, 10);
  const pupilGeo = new T.SphereGeometry(0.072, 10, 8);
  const glintGeo = new T.SphereGeometry(0.028, 6, 6);
  geos.push(eyeWhiteGeo, pupilGeo, glintGeo);
  const makeEye = (ez: number) => {
    const eye = new T.Mesh(eyeWhiteGeo, whiteMat);
    eye.position.set(0.58, 1.08, ez);
    const pupil = new T.Mesh(pupilGeo, darkMat);
    pupil.position.set(0.082, 0.01, ez > 0 ? 0.02 : -0.02);
    const glint = new T.Mesh(glintGeo, whiteMat);
    glint.position.set(0.125, 0.055, ez > 0 ? 0.035 : -0.035);
    eye.add(pupil, glint);
    headGroup.add(eye);
    return eye;
  };
  const eyeL = makeEye(-0.22);
  const eyeR = makeEye(0.22);

  const blushGeo = new T.SphereGeometry(0.12, 10, 8);
  geos.push(blushGeo);
  const blushL = new T.Mesh(blushGeo, blushMat);
  blushL.position.set(0.57, 0.86, -0.38);
  const blushR = new T.Mesh(blushGeo, blushMat);
  blushR.position.set(0.57, 0.86, 0.38);
  headGroup.add(blushL, blushR);

  // Seat-specific comical accessory (crown, leaf hat, goggles, headband, cap, bow, chef hat, propeller!)
  const accessory = createHippoAccessory(seat);
  headGroup.add(accessory.group);

  // Plump arms & kicking hind legs
  const pawGeo = new T.SphereGeometry(0.2, 12, 10);
  geos.push(pawGeo);
  const leftPaw = new T.Mesh(pawGeo, bodyMat);
  leftPaw.scale.set(1.28, 0.85, 0.9);
  leftPaw.position.set(0.46, 0.34, -0.45);
  leftPaw.castShadow = true;
  const rightPaw = new T.Mesh(pawGeo, bodyMat);
  rightPaw.scale.set(1.28, 0.85, 0.9);
  rightPaw.position.set(0.46, 0.34, 0.45);
  rightPaw.castShadow = true;
  bodyGroup.add(leftPaw, rightPaw);

  const leftFoot = new T.Mesh(pawGeo, bodyMat);
  leftFoot.scale.set(1.12, 0.8, 0.9);
  leftFoot.position.set(-0.4, 0.24, -0.38);
  const rightFoot = new T.Mesh(pawGeo, bodyMat);
  rightFoot.scale.set(1.12, 0.8, 0.9);
  rightFoot.position.set(-0.4, 0.24, 0.38);
  bodyGroup.add(leftFoot, rightFoot);

  // Juicy bulbous 3-puff cartoon fart cloud plume (replaces sharp triangular cone!)
  const plumeGroup = new T.Group();
  plumeGroup.position.set(-0.96, 0.54, 0);
  plumeGroup.visible = false;
  const puffGeo = new T.IcosahedronGeometry(1, 2);
  geos.push(puffGeo);

  const puffSpecs = [
    { x: -0.22, y: 0, z: 0, r: 0.28, core: true },
    { x: -0.62, y: 0.04, z: 0.04, r: 0.44, core: false },
    { x: -1.16, y: 0.1, z: -0.05, r: 0.56, core: false },
    { x: -1.72, y: 0.16, z: 0.06, r: 0.48, core: false },
  ];
  const plumePuffs: T.Mesh[] = [];
  for (const sp of puffSpecs) {
    const m = new T.Mesh(puffGeo, sp.core ? plumeCoreMat : plumeMat);
    m.position.set(sp.x, sp.y, sp.z);
    m.scale.set(sp.r * 1.15, sp.r * 0.92, sp.r);
    plumeGroup.add(m);
    plumePuffs.push(m);
  }
  bodyGroup.add(plumeGroup);

  const ringGeo = new T.RingGeometry(0.76, 0.92, 28);
  ringGeo.rotateX(-Math.PI / 2);
  geos.push(ringGeo);
  const localRing = new T.Mesh(ringGeo, localRingMat);
  localRing.position.y = 0.08;
  localRing.visible = false;
  root.add(localRing);

  return {
    root,
    bodyGroup,
    headGroup,
    rightPaw,
    leftFoot,
    rightFoot,
    tail,
    plumeGroup,
    plumePuffs,
    plumeMat,
    localRing,
    blushL,
    blushR,
    eyeL,
    eyeR,
    tuskL,
    tuskR,
    accessory,
    dispose() {
      accessory.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export type HippoCrewRig = {
  group: T.Group;
  update(view: FartTogetherView, localPlayerId: string, time: number): void;
  dispose(): void;
};

export function createHippoCrewRig(): HippoCrewRig {
  const group = new T.Group();
  const map = new Map<string, SingleHippo3D>();

  const updateHippo = (rig: SingleHippo3D, h: ViewHippo, view: FartTogetherView, isLocal: boolean, time: number) => {
    const rimR = view.raft.radius * 0.84 * WORLD_SCALE;
    const x = view.raft.x * WORLD_SCALE + Math.cos(h.worldAngle) * rimR;
    const z = view.raft.y * WORLD_SCALE + Math.sin(h.worldAngle) * rimR;
    const walkPhase = time * 17 + h.seat * 1.4;
    const bob = Math.sin(time * 4.4) * 0.09 + (h.moveDir !== 0 ? Math.abs(Math.sin(walkPhase)) * 0.15 : 0);

    rig.root.position.set(x, 0.56 + bob, z);
    const inward = h.worldAngle + Math.PI;
    const walkWobble = h.moveDir !== 0 ? Math.sin(walkPhase) * 0.16 : 0;
    rig.root.rotation.y = -(inward + walkWobble);

    const straining = h.farting || h.strain > 0.05;
    const strainShake = h.strain > 0.05 ? Math.sin(time * 50) * 0.09 : h.farting ? Math.sin(time * 34 + h.seat) * 0.04 : 0;
    const puff = h.farting ? 1.11 + Math.sin(time * 24 + h.seat) * 0.03 : h.strain > 0.05 ? 1.16 : 1;
    rig.bodyGroup.position.z = strainShake;
    rig.bodyGroup.scale.set(puff, 1 / Math.sqrt(puff), puff);
    rig.bodyGroup.rotation.z = h.farting ? 0.15 : h.stun > 0 ? -0.24 : 0;
    rig.headGroup.rotation.z = h.farting ? -0.08 : 0;

    // Animated kicking hind legs while scurrying along the rim
    const kick = h.moveDir !== 0 ? Math.sin(walkPhase) * 0.18 : 0;
    rig.leftFoot.position.x = -0.4 + kick;
    rig.rightFoot.position.x = -0.4 - kick;

    rig.tail.rotation.y = Math.sin(time * (h.farting ? 46 : 8) + h.seat) * 0.52;

    if (rig.accessory.propeller) {
      rig.accessory.propeller.rotation.y = time * (h.farting ? 26 : 6);
    }

    if (h.slapAnim > 0) {
      const swing = Math.sin((h.slapAnim / 0.28) * Math.PI);
      rig.rightPaw.position.set(0.24, 0.68 + swing * 0.36, 0.72 + swing * 0.58);
      rig.rightPaw.scale.set(1.55, 1.1, 1.45);
    } else {
      rig.rightPaw.position.set(0.46, 0.34, 0.45);
      rig.rightPaw.scale.set(1.28, 0.85, 0.9);
    }

    const eyeSquint = straining || h.stun > 0 ? 0.28 : 1;
    rig.eyeL.scale.y = eyeSquint;
    rig.eyeR.scale.y = eyeSquint;
    rig.tuskL.visible = straining;
    rig.tuskR.visible = straining;

    const blushOp = h.poopAnim > 0 || h.strain > 0.05 ? 0.88 : h.farting ? 0.34 : 0;
    (rig.blushL.material as T.MeshBasicMaterial).opacity = blushOp;

    // Bulbous animated volumetric fart plume
    const turbo = view.raft.turboTime > 0;
    const activeJet = h.fartPower > 0.08;
    rig.plumeGroup.visible = activeJet;
    if (activeJet) {
      const lenScale = (0.72 + h.fartPower * 0.78) * (turbo ? 1.38 : 1);
      rig.plumeMat.color.set(turbo ? "#ff8814" : "#9ee637");
      rig.plumeMat.emissive.set(turbo ? "#ffaa22" : "#b8f556");
      rig.plumeGroup.scale.set(lenScale, 0.9 + h.fartPower * 0.26, 0.9 + h.fartPower * 0.26);
      rig.plumePuffs.forEach((pf, idx) => {
        const pulse = 1 + Math.sin(time * 28 - idx * 1.4 + h.seat) * 0.16;
        const baseR = idx === 0 ? 0.28 : idx === 1 ? 0.44 : idx === 2 ? 0.56 : 0.48;
        pf.scale.set(baseR * 1.15 * pulse, baseR * 0.92 * pulse, baseR * pulse);
        pf.rotation.x = time * (4 + idx * 2);
      });
    }

    rig.localRing.visible = isLocal;
  };

  return {
    group,
    update(view, localPlayerId, time) {
      const seen = new Set<string>();
      for (const h of view.hippos) {
        seen.add(h.playerId);
        let rig = map.get(h.playerId);
        if (!rig) {
          rig = createSingleHippo3D(h.skin, h.seat);
          map.set(h.playerId, rig);
          group.add(rig.root);
        }
        updateHippo(rig, h, view, h.playerId === localPlayerId, time);
      }
      for (const [id, rig] of map) {
        if (!seen.has(id)) {
          group.remove(rig.root);
          rig.dispose();
          map.delete(id);
        }
      }
    },
    dispose() {
      for (const rig of map.values()) {
        group.remove(rig.root);
        rig.dispose();
      }
      map.clear();
    },
  };
}
