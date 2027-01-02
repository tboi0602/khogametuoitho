import * as T from "three";
import type { FartTogetherView } from "../../../../logic/types";
import { clayMaterial } from "../../clay-material";
import { WORLD_SCALE } from "../../lighting";

export type RaftRig = {
  group: T.Group;
  update(view: FartTogetherView, time: number): void;
  dispose(): void;
};

/**
 * Detailed striped clay-vinyl round inflatable raft with wooden plank deck, central brass drain boss,
 * 8 metallic D-ring rope cleats, air valve cap, fluttering crew pennant flag, dynamic radius scaling
 * (1–8 players), buoyant tilt, squash-and-stretch, poop swirls, and clean floating force arrow.
 */
export function createRaftRig(baseRadiusPx: number): RaftRig {
  const baseR = baseRadiusPx * WORLD_SCALE;
  const tubeR = baseR * 0.31;
  const majorR = baseR - tubeR * 0.72;

  const group = new T.Group();
  const radiusPivot = new T.Group();
  const bodyPivot = new T.Group();
  radiusPivot.add(bodyPivot);
  group.add(radiusPivot);

  const geometries: T.BufferGeometry[] = [];
  const materials: T.Material[] = [];

  const yellowMat = clayMaterial({ color: "#ffc93c", roughness: 0.42 }, 0.22, true);
  const coralMat = clayMaterial({ color: "#ff6b57", roughness: 0.42 }, 0.22, true);
  const seamMat = clayMaterial({ color: "#6e3824", roughness: 0.72 }, 0.08);
  const deckMat = clayMaterial({ color: "#ebd08e", roughness: 0.76 }, 0.12);
  const plankAltMat = clayMaterial({ color: "#deb971", roughness: 0.78 }, 0.1);
  const deckPoopMat = clayMaterial({ color: "#9c8747", roughness: 0.88 }, 0.08);
  const ropeMat = clayMaterial({ color: "#f7e8c4", roughness: 0.86 }, 0.12);
  const metalMat = clayMaterial({ color: "#526075", roughness: 0.36, metalness: 0.45 }, 0.14);
  const brassMat = clayMaterial({ color: "#f4b942", roughness: 0.34, metalness: 0.4 }, 0.18);
  const flagMat = clayMaterial({ color: "#ff4f6d", roughness: 0.45, side: T.DoubleSide }, 0.2, true);
  const wakeMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, depthWrite: false });
  const turboMat = new T.MeshBasicMaterial({ color: "#ff8c1a", transparent: true, opacity: 0.58, depthWrite: false });
  const poopMat = clayMaterial({ color: "#734622", roughness: 0.55 }, 0.15);
  const arrowMat = new T.MeshBasicMaterial({ color: "#fff07c", transparent: true, opacity: 0.85, depthWrite: false });

  materials.push(
    yellowMat, coralMat, seamMat, deckMat, plankAltMat, deckPoopMat, ropeMat,
    metalMat, brassMat, flagMat, wakeMat, turboMat, poopMat, arrowMat,
  );

  // 8 segmented inflatable buoyancy tubes
  const segArc = (Math.PI * 2) / 8;
  const segGeo = new T.TorusGeometry(majorR, tubeR, 20, 16, segArc + 0.03);
  segGeo.rotateX(Math.PI / 2);
  geometries.push(segGeo);

  for (let i = 0; i < 8; i++) {
    const mesh = new T.Mesh(segGeo, i % 2 === 0 ? yellowMat : coralMat);
    mesh.rotation.y = i * segArc;
    mesh.position.y = tubeR * 0.56;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bodyPivot.add(mesh);
  }

  // Raised seam bands + metallic rope cleats around outer rim
  const seamGeo = new T.TorusGeometry(tubeR * 1.01, 0.034, 8, 16);
  const cleatGeo = new T.BoxGeometry(0.16, 0.12, 0.22);
  geometries.push(seamGeo, cleatGeo);
  for (let i = 0; i < 8; i++) {
    const a = i * segArc;
    const seam = new T.Mesh(seamGeo, seamMat);
    seam.position.set(Math.cos(a) * majorR, tubeR * 0.56, -Math.sin(a) * majorR);
    seam.rotation.y = a + Math.PI / 2;
    bodyPivot.add(seam);

    const cleat = new T.Mesh(cleatGeo, metalMat);
    const cr = majorR + tubeR * 0.72;
    cleat.position.set(Math.cos(a + segArc * 0.5) * cr, tubeR * 0.72, -Math.sin(a + segArc * 0.5) * cr);
    cleat.rotation.y = a + segArc * 0.5;
    bodyPivot.add(cleat);
  }

  // Rubber inflation valve cap on the rim
  const valveGeo = new T.CylinderGeometry(0.11, 0.13, 0.14, 10);
  geometries.push(valveGeo);
  const valve = new T.Mesh(valveGeo, metalMat);
  valve.position.set(majorR * 0.96, tubeR * 1.54, 0);
  bodyPivot.add(valve);

  // Wooden deck + alternating slats + central brass drain boss
  const deckGeo = new T.CylinderGeometry(majorR * 0.84, majorR * 0.82, 0.24, 28);
  geometries.push(deckGeo);
  const deckMesh = new T.Mesh(deckGeo, deckMat);
  deckMesh.position.y = 0.12;
  deckMesh.receiveShadow = true;
  bodyPivot.add(deckMesh);

  const plankGeo = new T.BoxGeometry(majorR * 1.4, 0.045, 0.28);
  geometries.push(plankGeo);
  for (let i = -2; i <= 2; i++) {
    const plank = new T.Mesh(plankGeo, i % 2 === 0 ? plankAltMat : seamMat);
    plank.position.set(0, 0.245, i * 0.38);
    plank.scale.x = 1 - Math.abs(i) * 0.14;
    bodyPivot.add(plank);
  }

  const bossGeo = new T.CylinderGeometry(0.32, 0.36, 0.09, 14);
  geometries.push(bossGeo);
  const boss = new T.Mesh(bossGeo, brassMat);
  boss.position.y = 0.27;
  bodyPivot.add(boss);

  // Grab rope looped around the buoyancy ring
  const ropeGeo = new T.TorusGeometry(majorR + tubeR * 0.78, 0.06, 10, 40);
  ropeGeo.rotateX(Math.PI / 2);
  geometries.push(ropeGeo);
  const rope = new T.Mesh(ropeGeo, ropeMat);
  rope.position.y = tubeR * 0.72;
  bodyPivot.add(rope);

  // Cute mini crew pennant flag mounted cleanly at deck center-front edge
  const mastGeo = new T.CylinderGeometry(0.035, 0.045, 1.15, 8);
  const penGeo = new T.ConeGeometry(0.24, 0.62, 3);
  penGeo.rotateZ(Math.PI / 2);
  geometries.push(mastGeo, penGeo);
  const mastGroup = new T.Group();
  mastGroup.position.set(0, 0.25, 0);
  const mast = new T.Mesh(mastGeo, seamMat);
  mast.position.y = 0.56;
  const pennant = new T.Mesh(penGeo, flagMat);
  pennant.position.set(-0.3, 0.96, 0);
  mastGroup.add(mast, pennant);
  bodyPivot.add(mastGroup);

  // Water foam wake & turbo glow ring
  const wakeGeo = new T.RingGeometry(baseR * 0.92, baseR * 1.2, 36);
  wakeGeo.rotateX(-Math.PI / 2);
  geometries.push(wakeGeo);
  const wakeMesh = new T.Mesh(wakeGeo, wakeMat);
  wakeMesh.position.y = 0.04;
  radiusPivot.add(wakeMesh);

  const turboGeo = new T.RingGeometry(baseR * 1.05, baseR * 1.35, 36);
  turboGeo.rotateX(-Math.PI / 2);
  geometries.push(turboGeo);
  const turboRing = new T.Mesh(turboGeo, turboMat);
  turboRing.position.y = 0.08;
  turboRing.visible = false;
  radiusPivot.add(turboRing);

  // Subtle floating resultant force indicator
  const arrowGroup = new T.Group();
  const shaftGeo = new T.BoxGeometry(1.35, 0.08, 0.26);
  const tipGeo = new T.ConeGeometry(0.36, 0.62, 8);
  tipGeo.rotateZ(-Math.PI / 2);
  geometries.push(shaftGeo, tipGeo);
  const shaft = new T.Mesh(shaftGeo, arrowMat);
  shaft.position.x = baseR + 0.82;
  const tip = new T.Mesh(tipGeo, arrowMat);
  tip.position.x = baseR + 1.66;
  arrowGroup.add(shaft, tip);
  arrowGroup.position.y = 0.25;
  arrowGroup.visible = false;
  radiusPivot.add(arrowGroup);

  // Comical 3D poop swirl splats on deck
  const poopBaseGeo = new T.ConeGeometry(0.24, 0.34, 12);
  geometries.push(poopBaseGeo);
  const poopMeshes: T.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const pm = new T.Mesh(poopBaseGeo, poopMat);
    pm.visible = false;
    pm.castShadow = true;
    bodyPivot.add(pm);
    poopMeshes.push(pm);
  }

  return {
    group,
    update(view, time) {
      const { raft, poops, netForceX, netForceY } = view;
      const wx = raft.x * WORLD_SCALE;
      const wz = raft.y * WORLD_SCALE;
      const bob = Math.sin(time * 4.4) * 0.09;
      const rScale = raft.radius / baseRadiusPx;

      group.position.set(wx, bob, wz);
      radiusPivot.scale.set(rScale, 1, rScale);

      const tiltX = Math.max(-0.18, Math.min(0.18, raft.vy * 0.00055 + Math.sin(time * 3.1) * 0.03));
      const tiltZ = Math.max(-0.18, Math.min(0.18, -raft.vx * 0.00055 + Math.cos(time * 2.7) * 0.03));

      const sq = raft.squash;
      bodyPivot.rotation.set(tiltX, -raft.angle, tiltZ);
      bodyPivot.scale.set(1 + sq * 0.22, 1 - sq * 0.24, 1 + sq * 0.22);

      bodyPivot.visible = raft.invuln <= 0 || Math.floor(time * 16) % 2 === 0;
      deckMesh.material = raft.poopSlow > 0 ? deckPoopMat : deckMat;

      // Flutter mini crew flag opposite to raft motion
      const spd = Math.hypot(raft.vx, raft.vy);
      pennant.rotation.y = Math.sin(time * (10 + spd * 0.04)) * 0.28;

      const wakeScale = 1 + Math.sin(time * 5.2) * 0.045 + Math.min(0.22, spd * 0.00042);
      wakeMesh.scale.set(wakeScale, 1, wakeScale);

      turboRing.visible = raft.turboTime > 0;
      if (turboRing.visible) {
        const ts = 1 + Math.sin(time * 16) * 0.08;
        turboRing.scale.set(ts, 1, ts);
      }

      const fMag = Math.hypot(netForceX, netForceY);
      if (fMag > 25) {
        arrowGroup.visible = true;
        arrowGroup.rotation.y = -Math.atan2(netForceY, netForceX);
        arrowMat.color.set(raft.turboTime > 0 ? "#ff9224" : "#fff07c");
        arrowGroup.scale.set(Math.min(1.5, 0.8 + fMag * 0.0012), 1, 1);
      } else {
        arrowGroup.visible = false;
      }

      for (let i = 0; i < poopMeshes.length; i++) {
        const splat = poops[i];
        const pm = poopMeshes[i];
        if (!splat) {
          pm.visible = false;
          continue;
        }
        pm.visible = true;
        const dist = majorR * 0.65 * splat.radialFraction;
        pm.position.set(Math.cos(splat.localAngle) * dist, 0.38, Math.sin(splat.localAngle) * dist);
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
