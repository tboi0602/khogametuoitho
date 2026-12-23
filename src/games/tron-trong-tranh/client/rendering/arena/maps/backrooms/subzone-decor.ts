import * as T from "three";
import {
  backroomsSize,
  poolArea,
  poolToys,
} from "../../../../../logic/maps/backrooms";
import type { Scenery } from "../../scenery";
import { placard } from "../../props/placard";

function makePoolWaterTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#36c6d6";
  g.fillRect(0, 0, 512, 512);
  // Shimmering white-aqua caustic light net over shallow turquoise pool!
  g.strokeStyle = "rgba(220, 252, 255, 0.42)";
  g.lineWidth = 4;
  for (let i = 0; i < 42; i++) {
    const cx = (i * 137) % 512;
    const cy = (i * 211) % 512;
    const r = 24 + (i % 5) * 14;
    g.beginPath();
    g.ellipse(cx, cy, r, r * 0.65, (i % 4) * 0.4, 0, Math.PI * 2);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function makeBeachBallTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const stripes = ["#e8342e", "#f7f8fa", "#2674e8", "#f7f8fa", "#f5cb28", "#f7f8fa"];
  const sw = 256 / stripes.length;
  stripes.forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(i * sw, 0, sw + 1, 128);
  });
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeChalkboardTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1c382a";
  g.fillRect(0, 0, 512, 256);
  // Subtle chalk dust smudge
  g.fillStyle = "rgba(255,255,255,0.06)";
  g.fillRect(30, 30, 452, 196);
  g.strokeStyle = "rgba(244,248,242,0.82)";
  g.fillStyle = "rgba(244,248,242,0.85)";
  g.font = "600 28px Georgia, serif";
  g.fillText("DON'T LOOK BACK", 36, 68);
  g.font = "22px monospace";
  g.fillText("E = mc^2   |   LEVEL 0 -> POOLROOMS", 36, 122);
  g.fillText("EXIT -> ???", 36, 168);
  // Simple chalk chameleon doodle
  g.lineWidth = 3;
  g.beginPath();
  g.arc(410, 148, 28, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(410, 108, 14, 0, Math.PI * 2);
  g.stroke();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * 3 Iconic Backrooms Sub-zone Visuals:
 * 1. White-Tiled Poolrooms: luminous turquoise water, tiled pool arches, curved blue water
 *    slide, colorful beach balls & inflatable rings, bright overhead skylights
 * 2. Dark Classroom: dark-green wooden-framed chalkboard with chalk writing & dim tube
 * 3. Level ! Emergency Corridor: glowing crimson ceiling beacons, blue-white EXIT doors & stripes
 */
export function backroomsSubzoneDecor(room: T.Group, { add, box, beam, glow }: Scenery) {
  const { height: h } = backroomsSize;

  // --- 1. WHITE-TILED POOLROOMS ---
  const pw = poolArea.x1 - poolArea.x0;
  const pd = poolArea.z1 - poolArea.z0;
  const pcx = (poolArea.x0 + poolArea.x1) / 2;
  const pcz = (poolArea.z0 + poolArea.z1) / 2;
  const water = new T.Mesh(
    new T.PlaneGeometry(pw, pd),
    new T.MeshStandardMaterial({
      map: makePoolWaterTexture(),
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(pcx, 0.036, pcz);
  water.receiveShadow = true;
  water.matrixAutoUpdate = false;
  water.updateMatrix();
  room.add(water);

  // White-tiled semicircular Poolrooms archways spanning between columns
  for (const ax of [-8.7, -3.7]) {
    add(new T.TorusGeometry(2.05, 0.24, 8, 24, Math.PI), ax, 2.35, 12.0, 0xffffff, "pool_tile");
  }
  // Curved glossy blue water slide chute + side curbs + stainless safety rails
  const slideMat = new T.MeshStandardMaterial({
    color: 0x1e7ce6,
    roughness: 0.22,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  const slidePts = [
    new T.Vector3(-13.8, 1.38, 7.6),
    new T.Vector3(-13.8, 1.1, 8.55),
    new T.Vector3(-13.8, 0.68, 9.5),
    new T.Vector3(-13.8, 0.26, 10.55),
  ];
  const slideCurve = new T.CatmullRomCurve3(slidePts);
  const slideChute = new T.Mesh(new T.TubeGeometry(slideCurve, 20, 0.48, 12, false), slideMat);
  slideChute.scale.set(1.12, 0.42, 1);
  slideChute.castShadow = true;
  slideChute.receiveShadow = true;
  slideChute.matrixAutoUpdate = false;
  slideChute.updateMatrix();
  room.add(slideChute);
  // Glossy side safety rails following the chute curve + platform handrails
  for (const dx of [-0.48, 0.48]) {
    const railCurve = new T.CatmullRomCurve3(
      slidePts.map((p) => new T.Vector3(p.x + dx, p.y + 0.2, p.z)),
    );
    const rail = new T.Mesh(new T.TubeGeometry(railCurve, 18, 0.055, 8, false), slideMat);
    rail.matrixAutoUpdate = false;
    rail.updateMatrix();
    room.add(rail);
  }
  for (const sx of [-14.2, -13.4]) {
    beam([sx, 1.35, 7.4], [sx, 2.1, 7.4], 0.024, 0xd8e0e6, "metal");
  }

  // Colorful striped Beach Balls & Inflatable Pool Rings floating in the turquoise pool!
  const ballMat = new T.MeshStandardMaterial({
    map: makeBeachBallTexture(),
    roughness: 0.25,
  });
  const ringColors = [0xff4b7a, 0xffd22e, 0x35d68a];
  let rIdx = 0;
  for (const [tx, tz, tr, kind] of poolToys) {
    if (kind === "ball") {
      const ball = new T.Mesh(new T.SphereGeometry(tr, 16, 12), ballMat);
      ball.position.set(tx, tr * 0.78, tz);
      ball.rotation.set(0.4, tx, 0.2);
      ball.castShadow = true;
      ball.matrixAutoUpdate = false;
      ball.updateMatrix();
      room.add(ball);
    } else {
      add(
        new T.TorusGeometry(tr, tr * 0.34, 10, 22).rotateX(Math.PI / 2),
        tx,
        tr * 0.32,
        tz,
        ringColors[rIdx++ % ringColors.length],
        "grain",
      );
    }
  }

  // Luminous glowing white skylight ceiling panels over Poolrooms
  const skyMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd8fcff,
    emissiveIntensity: 1.85,
  });
  for (const sx of [-11.2, -6.2, -1.2]) {
    const sky = new T.Mesh(new T.BoxGeometry(2.6, 0.06, 2.6), skyMat);
    sky.position.set(sx, h - 0.03, 12.0);
    sky.matrixAutoUpdate = false;
    sky.updateMatrix();
    room.add(sky);
  }
  placard(room, "POOLROOMS", -6.2, 3.28, 6.115, 3.4, 0x1b8fa6, 0xffffff);

  // --- 2. DARK CLASSROOM ---
  // Dark green chalkboard with chalk text & wooden chalk tray flush on south wall
  const board = new T.Mesh(
    new T.PlaneGeometry(4.4, 1.75),
    new T.MeshStandardMaterial({ map: makeChalkboardTexture(), roughness: 0.88 }),
  );
  board.position.set(7.5, 1.88, 17.775);
  board.rotation.y = Math.PI;
  board.matrixAutoUpdate = false;
  board.updateMatrix();
  room.add(board);
  box(7.5, 0.98, 17.72, 4.56, 0.08, 0.12, 0x7a502c, "wood");
  // Single dim cold classroom ceiling tube
  glow([7.5, h - 0.16, 12.0], 0.12, 0xcce0ee, 0x8aa8be);
  placard(room, "PHÒNG HỌC", 7.5, 3.28, 6.115, 3.0, 0x263234, 0xd8e0dc);

  // --- 3. LEVEL ! RED-BLUE EMERGENCY CORRIDOR ---
  // Instanced glowing crimson emergency ceiling light bars running the entire 34 m hall!
  const redMat = new T.MeshStandardMaterial({
    color: 0xff4242,
    emissive: 0xff1616,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const beaconZ = [-13.5, -8.5, -3.5, 1.5, 6.5, 11.5, 15.5];
  const beacons = new T.InstancedMesh(new T.BoxGeometry(1.5, 0.08, 0.28), redMat, beaconZ.length);
  const m = new T.Matrix4();
  beaconZ.forEach((bz, i) => {
    m.makeTranslation(13.75, h - 0.06, bz);
    beacons.setMatrixAt(i, m);
  });
  beacons.instanceMatrix.needsUpdate = true;
  beacons.computeBoundingSphere();
  beacons.matrixAutoUpdate = false;
  beacons.updateMatrix();
  room.add(beacons);

  // Iconic bright blue-and-white EXIT doors at north & south corridor ends
  for (const [ez, yaw] of [
    [-15.84, 0],
    [17.84, Math.PI],
  ]) {
    box(13.75, 1.35, ez, 1.8, 2.7, 0.12, 0x2058b8, "metal");
    placard(room, "EXIT · LEVEL !", 13.75, 3.12, ez + (yaw === 0 ? 0.09 : -0.09), 2.4, 0x164498, 0xffffff, yaw);
  }
  // Crimson side-portal warning signs on Level 0 side
  for (const pz of [-11.0, 2.6]) {
    placard(room, "LEVEL !", 11.38, 3.22, pz, 2.2, 0x9c1618, 0xffecec, -Math.PI / 2);
  }
}
