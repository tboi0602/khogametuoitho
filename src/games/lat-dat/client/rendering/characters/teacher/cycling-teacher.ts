import * as T from "three";
import { bicyclePose } from "../../../../logic/solo/maps/school/plan";
import type { TeacherPose } from "../../../../logic/solo/hide-seek/view";
import { CampusMesh } from "../../arena/school/campus-mesh";
import { surfaceGrid } from "../../arena/school/parametric-surface";
import { mergeClay } from "../doll/merge-clay";
import { portrait } from "./portrait";

type P = [number, number, number];
const steel = "#bac1c2",
  rim = "#8c9392",
  green = "#207253",
  rubber = "#272326",
  skin = "#c78b70";

/** Scale multiplier for Cô Giáo and her bicycle (1.0x human scale matching campus doors & bicycles). */
export const CYCLING_TEACHER_MULT = 1.0;

function buildSpokedWheel(): { group: T.Group; dispose(): void } {
  const raw = new T.Group();
  const rubberMat = new T.MeshStandardMaterial({ color: rubber, roughness: 0.85 });
  const steelMat = new T.MeshStandardMaterial({ color: steel, roughness: 0.35, metalness: 0.72 });
  const rimMat = new T.MeshStandardMaterial({ color: rim, roughness: 0.4, metalness: 0.65 });

  const tire = new T.Mesh(new T.TorusGeometry(0.31, 0.021, 9, 28), rubberMat);
  tire.rotation.y = Math.PI / 2;
  const wheelRim = new T.Mesh(new T.TorusGeometry(0.283, 0.012, 7, 28), steelMat);
  wheelRim.rotation.y = Math.PI / 2;
  const hub = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.13, 8), rimMat);
  hub.rotation.z = Math.PI / 2;
  raw.add(tire, wheelRim, hub);

  const spokeGeo = new T.CylinderGeometry(0.0028, 0.0028, 0.56, 4);
  for (let i = 0; i < 10; i++) {
    const spoke = new T.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 10;
    raw.add(spoke);
  }
  // Bake tire + rim + hub + all spokes into ONE single draw call (cuts 28 draw calls across both wheels!)
  const group = mergeClay([raw]);
  group.traverse((o) => {
    o.castShadow = false;
  });
  raw.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  rubberMat.dispose();
  steelMat.dispose();
  rimMat.dispose();

  return {
    group,
    dispose() {
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          (o.material as T.Material).dispose();
        }
      });
    },
  };
}

function buildStaticBikeFrame(m: CampusMesh) {
  function line(col: string, r: number, ...points: P[]) {
    points.slice(1).forEach((p, i) => m.rod(col, points[i], p, r));
  }
  const { gripX, gripY, gripZ } = bicyclePose;
  for (const s of [-1, 1]) {
    const z = s * 0.522;
    // Fenders, chainstays, fork, rear carrier rack, handlebars & brake cables
    for (let i = 0; i < 24; i++) {
      const a = (i - 11.5) * 0.1 - s * 0.32;
      m.box(i % 4 ? green : "#306850", 0, 0.33 + 0.353 * Math.cos(a), z + 0.353 * Math.sin(a), 0.056, 0.012, 0.036, a);
    }
    line(green, 0.012, [0.042 * s, 0.33, -0.522], [0.032 * s, 0.31, -0.09], [0, 0.745, -0.166], [0.042 * s, 0.33, -0.522]);
    line(green, 0.016, [0.042 * s, 0.33, 0.522], [0.037 * s, 0.43, 0.47], [0, 0.655, 0.39]);
    line(steel, 0.008, [s * 0.05, 0.33, -0.522], [s * 0.071, 0.714, -0.709], [s * 0.072, 0.714, -0.304], [0, 0.732, -0.17]);
    for (let i = 0; i < 5; i++) line(rim, 0.006, [-0.072, 0.714, -0.7 + i * 0.09], [0.072, 0.714, -0.7 + i * 0.09]);
    line(
      steel,
      0.014,
      [0, 0.944, 0.337],
      [s * 0.124, 0.969, 0.37],
      [s * 0.208, 1.042, 0.392],
      [s * (gripX - 0.0075), gripY + 0.0125, gripZ + 0.0705],
      [s * (gripX + 0.0075), gripY - 0.0125, gripZ - 0.0705],
    );
    line(rubber, 0.019, [s * (gripX - 0.0075), gripY + 0.0125, gripZ + 0.0705], [s * (gripX + 0.0075), gripY - 0.0125, gripZ - 0.0705]);
    line("#403e3b", 0.006, [s * 0.199, 1.04, 0.38], [s * 0.163, 0.886, 0.37], [0, 0.745, 0.397]);
    line(rim, 0.007, [s * 0.051, 0.33, 0.522], [s * 0.15, 0.73, 0.49]);
  }
  // Classic Vietnamese step-through green frame + saddle + headlamp + chain guard
  line(green, 0.024, [0, 0.763, -0.169], [0, 0.308, -0.09], [0, 0.346, 0.16], [0, 0.416, 0.26], [0, 0.68, 0.383], [0, 0.87, 0.351]);
  line(green, 0.018, [0, 0.533, -0.131], [0, 0.461, -0.003], [0, 0.465, 0.122], [0, 0.528, 0.233], [0, 0.764, 0.368]);
  line(steel, 0.016, [0, 0.74, -0.165], [0, 0.832, -0.184]);
  line(steel, 0.018, [0, 0.86, 0.35], [0, 0.944, 0.337]);
  m.ball("#302529", 0, 0.843, -0.197, 0.101, 0.039, 0.141);
  m.ball("#614132", 0, 0.853, -0.214, 0.093, 0.037, 0.111);
  m.ring("#c9b98b", 0.066, 0.31, -0.09, 0.102, [1, 0, 0]);
  m.box("#38664d", -0.061, 0.322, -0.317, 0.038, 0.13, 0.46);
  m.ball(steel, 0, 0.821, 0.414, 0.04, 0.04, 0.059);
  m.ball("#fff0ac", 0, 0.824, 0.445, 0.036, 0.036, 0.036);

  // Wire front basket with 3 school exercise books
  for (let i = 0; i <= 14; i++) {
    const t = i / 7 - 1;
    for (const s of [-1, 1]) {
      line(steel, 0.0022, [0.145 * t, 0.724, 0.57 + s * 0.103], [0.203 * t, 0.995, 0.57 + s * 0.15]);
      line(rim, 0.002, [0.145 * s, 0.724, 0.57 + t * 0.103], [0.203 * s, 0.995, 0.57 + t * 0.15]);
    }
  }
  for (let j = 0; j <= 10; j++) {
    const t = j / 10,
      w = 0.145 + t * 0.058,
      d = 0.103 + t * 0.047,
      y = 0.724 + 0.271 * t;
    line(steel, j === 10 || j === 0 ? 0.007 : 0.0022, [-w, y, 0.57 - d], [-w, y, 0.57 + d], [w, y, 0.57 + d], [w, y, 0.57 - d], [-w, y, 0.57 - d]);
  }
  for (let i = 0; i < 3; i++) {
    m.box(["#407e9d", "#f7edd3", "#343749"][i], -0.025 + i * 0.027, 0.888, 0.509 + i * 0.036, 0.222, 0.315, 0.031, -0.1);
    m.box("#f8e9c6", -0.025 + i * 0.027, 1.044, 0.494 + i * 0.036, 0.214, 0.005, 0.024, -0.1);
  }
}

function buildSeatedTeacherUpper(m: CampusMesh) {
  const { gripX, gripY, gripZ } = bicyclePose;
  // Shared embroidered lotus áo dài bodice & graceful flowing front/rear tà seated over the saddle!
  const tunic = m.surface("cycling-teacher-silk", 512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    for (const [i, col] of ["#281e41", "#1c142e", "#211639", "#132953", "#027a83", "#172246"].entries()) {
      g.addColorStop([0, 0.25, 0.43, 0.61, 0.73, 1][i], col);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = "#5c9434";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(120, 230);
    c.bezierCurveTo(220, 270, 290, 210, 390, 170);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const x = 135 + i * 20,
        y = 240 - i * i * 0.38 + Math.sin(i * 3.8) * 10;
      c.fillStyle = ["#d4267a", "#f34597", "#ff79ac"][i % 3];
      c.beginPath();
      c.arc(x, y, 7, 0, Math.PI * 2);
      c.fill();
    }
  });
  tunic.side = T.DoubleSide;

  // Seated torso centered over the saddle `(0, 0.87, -0.20)` leaning gently forward toward handlebars
  const seatZ = -0.2;
  const torsoOffsetY = 0.03;
  const bodice = surfaceGrid(28, 9, (u, _v, _i, j) => {
    const rows: [number, number, number, number][] = [
      [0.86, 0.165, 0.13, seatZ],
      [0.94, 0.145, 0.11, seatZ + 0.02],
      [1.03, 0.135, 0.098, seatZ + 0.04],
      [1.12, 0.152, 0.106, seatZ + 0.06],
      [1.2, 0.16, 0.112, seatZ + 0.08],
      [1.28, 0.172, 0.094, seatZ + 0.095],
      [1.33, 0.162, 0.075, seatZ + 0.1],
      [1.35, 0.125, 0.066, seatZ + 0.1],
      [1.37, 0.075, 0.06, seatZ + 0.095],
      [1.39, 0.052, 0.054, seatZ + 0.09],
    ];
    const [y, w, d, zc] = rows[j];
    const a = (u - 0.5) * 2 * Math.PI;
    return [w * Math.sin(a), y + torsoOffsetY, zc + d * Math.cos(a), u, y / 1.4];
  });
  m.geometry(bodice, tunic);

  // Flowing rear & front áo dài silk panels draped over the saddle & rear rack!
  const rearTail = surfaceGrid(18, 10, (u, v) => {
    const x = (u - 0.5) * (0.28 + 0.12 * (1 - v));
    const y = 0.52 + 0.37 * v + torsoOffsetY;
    const z = seatZ - 0.13 - (1 - v) * 0.28 + Math.sin(u * Math.PI) * 0.04;
    return [x, y, z, u, 0.35 + v * 0.35];
  });
  m.geometry(rearTail, tunic);

  const frontTail = surfaceGrid(16, 8, (u, v) => {
    const x = (u - 0.5) * (0.24 + 0.06 * (1 - v));
    const y = 0.62 + 0.27 * v + torsoOffsetY;
    const z = seatZ + 0.11 + (1 - v) * 0.22;
    return [x, y, z, u, 0.35 + v * 0.35];
  });
  m.geometry(frontTail, tunic);

  // Authentic real photograph head (`portrait` from `co-giao.png`) seated naturally above collar!
  m.local([0, torsoOffsetY, seatZ + 0.1], [1, 1, 1], () => {
    portrait(m);
  });

  // Both sleeves & hands reaching cleanly forward from shoulders to grip the rubber handlebar grips!
  const sleeveColor = "#241a39";
  for (const s of [-1, 1]) {
    const sh: P = [s * 0.165, 1.3 + torsoOffsetY, seatZ + 0.095];
    const el: P = [s * 0.23, 1.11 + torsoOffsetY, seatZ + 0.24];
    const hand: P = [s * gripX, gripY + 0.02, gripZ];
    m.rod(sleeveColor, sh, el, 0.048);
    m.rod(sleeveColor, el, [el[0] * 0.65 + hand[0] * 0.35, el[1] * 0.65 + hand[1] * 0.35, el[2] * 0.65 + hand[2] * 0.35], 0.041);
    m.rod(skin, [el[0] * 0.65 + hand[0] * 0.35, el[1] * 0.65 + hand[1] * 0.35, el[2] * 0.65 + hand[2] * 0.35], hand, 0.029);
    m.ball(skin, hand[0], hand[1], hand[2], 0.038, 0.028, 0.044);
  }
}

export type CyclingTeacherModel = {
  group: T.Group;
  update(pose: TeacherPose, dt: number): void;
  dispose(): void;
};

/**
 * Live animated Cô Giáo cycling around THCS Nguyễn Thái Bình on her classic green bicycle:
 * spinning spoked wheels, rotating crank & pedals, pumping pink-satin trouser legs, flowing dark-purple
 * lotus áo dài, authentic portrait face (`co-giao.png`), and gentle turn lean!
 */
export function buildCyclingTeacher(anisotropy = 8): CyclingTeacherModel {
  const root = new T.Group();
  const leanGroup = new T.Group();
  leanGroup.scale.setScalar(bicyclePose.scale * CYCLING_TEACHER_MULT);
  root.add(leanGroup);

  const staticMesh = new CampusMesh(() => {}, anisotropy);
  buildStaticBikeFrame(staticMesh);
  buildSeatedTeacherUpper(staticMesh);
  const baked = staticMesh.flush();
  baked.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = true;
  });
  leanGroup.add(baked);

  const frontWheel = buildSpokedWheel();
  frontWheel.group.position.set(0, 0.33, 0.522);
  const rearWheel = buildSpokedWheel();
  rearWheel.group.position.set(0, 0.33, -0.522);
  leanGroup.add(frontWheel.group, rearWheel.group);

  // Shared materials/geometries for rotating crank + animated pedaling legs (pink satin trousers + dark flats)
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];
  const trackG = <G extends T.BufferGeometry>(g: G) => {
    geos.push(g);
    return g;
  };
  const trackM = <M extends T.Material>(m: M) => {
    mats.push(m);
    return m;
  };

  const satinMat = trackM(new T.MeshStandardMaterial({ color: "#f689b8", roughness: 0.65 }));
  const shoeMat = trackM(new T.MeshStandardMaterial({ color: "#271b26", roughness: 0.72 }));
  const steelMat = trackM(new T.MeshStandardMaterial({ color: steel, roughness: 0.35, metalness: 0.7 }));
  const pedalMat = trackM(new T.MeshStandardMaterial({ color: rubber, roughness: 0.88 }));

  const crankPivot = new T.Group();
  crankPivot.position.set(0, 0.31, -0.09);
  leanGroup.add(crankPivot);
  const crankArmGeo = trackG(new T.CylinderGeometry(0.011, 0.011, 0.14, 8));
  const pedalGeo = trackG(new T.BoxGeometry(0.095, 0.026, 0.07));

  const pedals: T.Mesh[] = [];
  const thighs: T.Mesh[] = [];
  const shins: T.Mesh[] = [];
  const shoes: T.Mesh[] = [];

  const thighGeo = trackG(new T.CylinderGeometry(0.074, 0.068, 0.38, 12));
  const shinGeo = trackG(new T.CylinderGeometry(0.066, 0.078, 0.4, 12));
  const shoeGeo = trackG(new T.BoxGeometry(0.088, 0.052, 0.19));

  for (const s of [-1, 1]) {
    const arm = new T.Mesh(crankArmGeo, steelMat);
    arm.position.set(s * 0.08, s * 0.065, 0);
    crankPivot.add(arm);

    const pedal = new T.Mesh(pedalGeo, pedalMat);
    pedal.position.set(s * 0.135, s * 0.13, 0);
    crankPivot.add(pedal);
    pedals.push(pedal);

    const thigh = new T.Mesh(thighGeo, satinMat);
    const shin = new T.Mesh(shinGeo, satinMat);
    const shoe = new T.Mesh(shoeGeo, shoeMat);
    leanGroup.add(thigh, shin, shoe);
    thighs.push(thigh);
    shins.push(shin);
    shoes.push(shoe);
  }

  // Soft ground contact shadow scaled to match the 2x larger moving bicycle
  const shadowGeo = trackG(new T.CircleGeometry(0.75 * CYCLING_TEACHER_MULT, 20));
  const shadowMat = trackM(new T.MeshBasicMaterial({ color: 0x352f22, transparent: true, opacity: 0.24, depthWrite: false }));
  const shadow = new T.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.65, 1.45, 1);
  shadow.position.y = 0.018;
  root.add(shadow);

  const upVec = new T.Vector3(0, 1, 0);
  const segDir = new T.Vector3();
  const segQuat = new T.Quaternion();

  function placeLimb(mesh: T.Mesh, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    mesh.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    segDir.set(bx - ax, by - ay, bz - az);
    const len = segDir.length();
    if (len > 1e-4) {
      segDir.divideScalar(len);
      segQuat.setFromUnitVectors(upVec, segDir);
      mesh.quaternion.copy(segQuat);
    }
  }

  function posePedaling(angle: number) {
    frontWheel.group.rotation.x = angle;
    rearWheel.group.rotation.x = angle;
    crankPivot.rotation.x = angle * 0.72;
    const crankA = angle * 0.72;
    // Keep pedals level while orbiting around crank axle
    pedals[0].rotation.x = -crankA;
    pedals[1].rotation.x = -crankA;

    const crankY = 0.31,
      crankZ = -0.09,
      crankR = 0.13;
    const hipY = 0.87,
      hipZ = -0.2;

    for (let idx = 0; idx < 2; idx++) {
      const s = idx === 0 ? -1 : 1;
      const a = crankA + (s > 0 ? 0 : Math.PI);
      const footX = s * 0.135;
      const footY = crankY + Math.cos(a) * crankR + 0.035;
      const footZ = crankZ + Math.sin(a) * crankR;
      const hipX = s * 0.095;

      // Simple 2-bone knee IK in the sagittal (Y-Z) plane so knees pump cleanly forward!
      const dy = footY - hipY;
      const dz = footZ - hipZ;
      const d = Math.max(0.18, Math.min(0.75, Math.hypot(dy, dz)));
      const l1 = 0.38,
        l2 = 0.4;
      const cosKnee = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
      const bend = Math.acos(cosKnee);
      const baseAngle = Math.atan2(dz, -dy);
      const thighAngle = baseAngle + bend;
      const kneeX = s * 0.125;
      const kneeY = hipY - Math.cos(thighAngle) * l1;
      const kneeZ = hipZ + Math.sin(thighAngle) * l1;

      placeLimb(thighs[idx], hipX, hipY, hipZ, kneeX, kneeY, kneeZ);
      placeLimb(shins[idx], kneeX, kneeY, kneeZ, footX, footY, footZ);
      shoes[idx].position.set(footX, footY - 0.015, footZ + 0.035);
    }
  }

  posePedaling(0);

  return {
    group: root,
    update(pose: TeacherPose) {
      root.position.set(pose.x, pose.y, pose.z);
      root.rotation.y = pose.yaw;
      leanGroup.rotation.z = pose.lean;
      posePedaling(pose.wheel);
    },
    dispose() {
      staticMesh.dispose();
      frontWheel.dispose();
      rearWheel.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
