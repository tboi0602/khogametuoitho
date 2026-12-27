import * as T from "three";
import type { MuseumSpec } from "../../../../logic/solo/maps/museum";
import type { MuseumView } from "../../../../logic/solo/museum/simulation";
import { solidShapes, type Shapes } from "../../solid-shapes";

/**
 * Outdoor Museum South Courtyard, City Escape Street, Streetlamps, Trees,
 * and the Animated 3D Getaway Cargo Truck!
 *
 * Emits all static plaza/road/fence/curb geometry into the caller's shared `s` (`level.solid`)
 * and `decor` batches BEFORE `s.mesh()` -> ZERO empty sky outside the open Exit Door,
 * 100% solid ground & camera bounds, and ZERO extra PointLights!
 */
export function createMuseumExit(spec: MuseumSpec, s: Shapes, decor: Shapes, parent: T.Group) {
  const { halfD, exitGate, truck } = spec;
  const group = new T.Group();
  const disposables: (T.BufferGeometry | T.Material)[] = [];

  const plazaD = truck.plazaMaxZ - halfD;
  const plazaCZ = (halfD + truck.plazaMaxZ) / 2;
  const roadD = 7.8;
  const roadCZ = truck.plazaMaxZ + roadD / 2;
  const farWalkCZ = truck.plazaMaxZ + roadD + 2.6;

  // =========================================================================
  // 1. OUTDOOR TRAVERTINE COURTYARD, ASPHALT STREET, CURBS, LAMPS & TREES
  // =========================================================================
  // Courtyard stone plaza (flush at y = 0 right outside the South Exit Door!)
  s.box("#dfd6c5", 34, 0.8, plazaD + 0.4, 0, -0.4, plazaCZ);
  // Royal crimson carpet runner leading out through the open doors toward the Getaway Truck
  decor.box("#9e2634", 4.2, 0.032, plazaD - 0.6, 0, 0.016, plazaCZ - 0.1);
  decor.box("#e8b84c", 4.42, 0.022, plazaD - 0.4, 0, 0.011, plazaCZ - 0.1);
  // Exterior museum portico columns & canopy framing the South Exit outside
  for (const side of [-1, 1]) {
    s.add(new T.CylinderGeometry(0.42, 0.46, 4.4, 10), "#f5ebda", side * (exitGate.halfW + 1.35), 2.2, halfD + 1.35);
    decor.box("#dca73b", 1.1, 0.28, 1.1, side * (exitGate.halfW + 1.35), 4.35, halfD + 1.35);
    decor.box("#e6dac4", 1.1, 0.34, 1.1, side * (exitGate.halfW + 1.35), 0.17, halfD + 1.35);
  }
  decor.box("#f5ebda", exitGate.halfW * 2 + 4.2, 0.42, 2.2, 0, 4.65, halfD + 1.15);
  decor.box("#dca73b", exitGate.halfW * 2 + 4.4, 0.14, 2.34, 0, 4.42, halfD + 1.15);

  // Side wrought-iron courtyard walls & stone pillars (matches Rapier bounds at x = ±14.2!)
  for (const side of [-1, 1]) {
    const fx = side * 14.2;
    s.box("#cbd5e1", 0.56, 0.72, 14.6, fx, 0.36, halfD + 7.2);
    decor.box("#334155", 0.16, 0.14, 14.6, fx, 2.15, halfD + 7.2);
    for (let i = 0; i <= 7; i++) {
      const fz = halfD + 0.6 + i * 1.95;
      decor.box("#1e293b", 0.12, 1.55, 0.12, fx, 1.45, fz);
    }
    // Marble planters with manicured round courtyard trees
    for (const px of [side * 7.8, side * 11.4]) {
      decor.box("#e6dac4", 1.4, 0.78, 1.4, px, 0.39, halfD + 2.2);
      decor.box("#5c3a21", 1.1, 0.14, 1.1, px, 0.8, halfD + 2.2);
      decor.add(new T.CylinderGeometry(0.16, 0.22, 1.2, 7), "#6d4c33", px, 1.4, halfD + 2.2);
      decor.add(new T.SphereGeometry(0.95, 10, 8), "#2f855a", px, 2.45, halfD + 2.2);
    }
  }

  // Wide Asphalt Escape Road stretching far left & right (`x = -46 .. +62`) so truck accelerates away realistically!
  s.box("#2b3442", 108, 0.72, roadD, 8, -0.42, roadCZ);
  decor.box("#cbd5e1", 108, 0.14, 0.45, 8, 0.02, truck.plazaMaxZ);
  decor.box("#cbd5e1", 108, 0.14, 0.45, 8, 0.02, truck.plazaMaxZ + roadD);
  // Yellow dashed road lane markings
  for (let rx = -40; rx <= 56; rx += 5.2) {
    decor.box("#facc15", 2.6, 0.02, 0.24, rx, -0.05, roadCZ);
  }
  // Opposite city sidewalk, lush boulevard hedges, trees & warm streetlamps!
  s.box("#d6d0c4", 108, 0.8, 5.2, 8, -0.38, farWalkCZ);
  decor.box("#276749", 104, 0.95, 1.1, 8, 0.5, truck.plazaMaxZ + roadD + 4.2);
  for (let lx = -32; lx <= 48; lx += 10) {
    // Classic wrought-iron boulevard streetlamp with warm glowing orb
    decor.add(new T.CylinderGeometry(0.09, 0.14, 4.6, 8), "#1e293b", lx, 2.3, truck.plazaMaxZ + roadD + 1.0);
    decor.box("#1e293b", 0.9, 0.12, 0.12, lx, 4.55, truck.plazaMaxZ + roadD + 0.65);
    decor.add(new T.SphereGeometry(0.28, 8, 8), "#fef08a", lx, 4.42, truck.plazaMaxZ + roadD + 0.28);
    // Stylized boulevard tree between lamps
    const tx = lx + 5;
    decor.add(new T.CylinderGeometry(0.24, 0.34, 2.4, 8), "#6d4c33", tx, 1.2, truck.plazaMaxZ + roadD + 2.6);
    decor.add(new T.SphereGeometry(1.45, 10, 8), "#38a169", tx, 3.15, truck.plazaMaxZ + roadD + 2.6);
    decor.add(new T.SphereGeometry(1.05, 8, 8), "#2f855a", tx + 0.55, 3.7, truck.plazaMaxZ + roadD + 2.4);
  }

  // =========================================================================
  // 2. ANIMATED 3D GETAWAY CARGO TRUCK (Parked facing +X outside Exit Door!)
  // =========================================================================
  const truckRoot = new T.Group();
  truckRoot.position.set(truck.x, 0, truck.z);

  // Static truck body parts merged into 1 crisp mesh
  const bodyShapes = solidShapes();
  // Chassis undercarriage
  bodyShapes.box("#111827", 7.4, 0.38, 2.55, 0.25, 0.66, 0);
  // Rear cargo box (open on -Z side facing museum so loot visibly loads in!)
  bodyShapes.box("#243447", 5.0, 0.18, 2.75, -0.95, 0.94, 0); // cargo floor
  bodyShapes.box("#243447", 5.0, 0.2, 2.75, -0.95, 3.24, 0); // cargo roof
  bodyShapes.box("#1e293b", 5.0, 2.26, 0.18, -0.95, 2.09, 1.28); // far +Z wall
  bodyShapes.box("#1e293b", 0.2, 2.26, 2.74, -3.38, 2.09, 0); // rear -X wall
  bodyShapes.box("#1e293b", 0.2, 2.26, 2.74, 1.48, 2.09, 0); // front bulkhead behind cab
  // Gold heist racing stripe along cargo roof & cab!
  bodyShapes.box("#facc15", 5.08, 0.16, 2.82, -0.95, 3.04, 0);
  // Side -Z cargo frame piers flanking the 2.8m wide loading bay opening!
  bodyShapes.box("#243447", 1.15, 2.26, 0.18, -2.85, 2.09, -1.28);
  bodyShapes.box("#243447", 1.05, 2.26, 0.18, 1.0, 2.09, -1.28);
  // Front armored Cab (`+X` nose)
  bodyShapes.box("#1e293b", 2.25, 1.98, 2.55, 2.72, 1.84, 0);
  bodyShapes.box("#facc15", 2.3, 0.14, 2.6, 2.72, 1.45, 0);
  bodyShapes.box("#7dd3fc", 0.12, 0.85, 2.1, 3.84, 2.22, 0); // windshield
  bodyShapes.box("#7dd3fc", 1.1, 0.78, 0.12, 2.82, 2.22, -1.26); // driver/side window
  bodyShapes.box("#7dd3fc", 1.1, 0.78, 0.12, 2.82, 2.22, 1.26);
  // Front chrome grille, bumper, glowing headlights & rear taillights + exhaust pipe!
  bodyShapes.box("#94a3b8", 0.16, 0.52, 1.75, 3.88, 1.18, 0);
  bodyShapes.box("#475569", 0.32, 0.34, 2.72, 3.92, 0.72, 0);
  bodyShapes.box("#fef08a", 0.18, 0.26, 0.36, 3.9, 1.15, -0.92);
  bodyShapes.box("#fef08a", 0.18, 0.26, 0.36, 3.9, 1.15, 0.92);
  bodyShapes.box("#ef4444", 0.14, 0.28, 0.42, -3.5, 1.1, -0.96);
  bodyShapes.box("#ef4444", 0.14, 0.28, 0.42, -3.5, 1.1, 0.96);
  bodyShapes.add(new T.CylinderGeometry(0.08, 0.08, 0.75, 8).rotateZ(Math.PI / 2), "#64748b", -3.62, 0.56, 0.82);

  const truckBodyMesh = bodyShapes.mesh();
  truckBodyMesh.castShadow = true;
  truckBodyMesh.receiveShadow = true;
  disposables.push(truckBodyMesh.geometry, truckBodyMesh.material as T.Material);
  truckRoot.add(truckBodyMesh);

  // Hinged Side Loading Ramp / Cargo Door facing `-Z` (museum courtyard): lowered open while parked, slams shut when driving!
  const rampPivot = new T.Group();
  rampPivot.position.set(-0.9, 0.96, -1.32);
  const rampGeo = new T.BoxGeometry(2.74, 2.08, 0.14);
  const rampMat = new T.MeshStandardMaterial({ color: "#334155", roughness: 0.6, metalness: 0.2 });
  const rampMesh = new T.Mesh(rampGeo, rampMat);
  rampMesh.position.set(0, 1.04, 0);
  const stripeGeo = new T.BoxGeometry(2.54, 0.16, 0.18);
  const stripeMat = new T.MeshBasicMaterial({ color: "#facc15" });
  const rampStripe = new T.Mesh(stripeGeo, stripeMat);
  rampStripe.position.set(0, 1.65, 0);
  rampPivot.add(rampMesh, rampStripe);
  rampPivot.rotation.x = -Math.PI * 0.62; // parked open as a slanted loading ramp!
  disposables.push(rampGeo, rampMat, stripeGeo, stripeMat);
  truckRoot.add(rampPivot);

  // Visible Stacked Treasure Loot inside the cargo bed (scales straight UP from the cargo floor as Thief loads!)
  const lootShapes = solidShapes();
  lootShapes.box("#b45309", 1.1, 0.75, 0.95, -0.7, 0.38, 0.25); // wooden treasure crate
  lootShapes.box("#facc15", 0.9, 0.65, 0.85, 0.65, 0.34, 0.3); // golden heist chest
  lootShapes.add(new T.CylinderGeometry(0.16, 0.16, 1.4, 8).rotateZ(Math.PI / 2), "#fef3c7", -0.1, 0.88, 0.15); // rolled canvas #1
  lootShapes.add(new T.CylinderGeometry(0.15, 0.15, 1.35, 8).rotateZ(Math.PI / 2), "#fde68a", 0.05, 0.9, 0.45); // rolled canvas #2
  lootShapes.add(new T.SphereGeometry(0.38, 8, 8), "#d97706", -0.45, 0.34, -0.52); // stuffed loot sack
  lootShapes.add(new T.SphereGeometry(0.32, 8, 8), "#f59e0b", 0.45, 0.3, -0.48); // stuffed loot sack #2
  const lootMesh = lootShapes.mesh();
  lootMesh.position.set(-1.0, 1.04, 0);
  lootMesh.visible = false;
  disposables.push(lootMesh.geometry, lootMesh.material as T.Material);
  truckRoot.add(lootMesh);

  // 4 Spinning Truck Wheels (black rubber tires + silver rims)
  const tireGeo = new T.CylinderGeometry(0.56, 0.56, 0.36, 14).rotateX(Math.PI / 2);
  const tireMat = new T.MeshStandardMaterial({ color: "#111827", roughness: 0.85 });
  const rimGeo = new T.CylinderGeometry(0.28, 0.28, 0.4, 8).rotateX(Math.PI / 2);
  const rimMat = new T.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.65, roughness: 0.3 });
  disposables.push(tireGeo, tireMat, rimGeo, rimMat);

  const wheels: T.Group[] = [];
  for (const [wx, wz] of [
    [-2.05, -1.28],
    [-2.05, 1.28],
    [2.55, -1.28],
    [2.55, 1.28],
  ] as const) {
    const w = new T.Group();
    w.position.set(wx, 0.56, wz);
    w.add(new T.Mesh(tireGeo, tireMat), new T.Mesh(rimGeo, rimMat));
    truckRoot.add(w);
    wheels.push(w);
  }

  // Animated Exhaust Smoke Puffs trailing behind the truck when accelerating away!
  const puffGeo = new T.SphereGeometry(0.36, 8, 6);
  const puffMat = new T.MeshBasicMaterial({ color: "#e2e8f0", transparent: true, opacity: 0.72 });
  disposables.push(puffGeo, puffMat);
  const puffs = Array.from({ length: 6 }, () => {
    const mesh = new T.Mesh(puffGeo, puffMat);
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });

  group.add(truckRoot);
  parent.add(group);

  let prevX = truck.x;
  let rampOpenLerp = 1;

  function sync(m: MuseumView, seconds: number, dt: number) {
    const dx = m.truckX - prevX;
    prevX = m.truckX;
    truckRoot.visible = m.truckX < 62;
    truckRoot.position.x = m.truckX;

    // Gentle diesel engine idle/acceleration suspension rumble!
    const driving = m.escapePhase === "driving";
    const loading = m.escapePhase === "loading";
    truckRoot.position.y = driving ? Math.abs(Math.sin(seconds * 26)) * 0.055 : 0;

    // Spin all 4 wheels smoothly proportional to real truck travel speed!
    if (Math.abs(dx) > 1e-4) {
      const rotDelta = -dx / 0.56;
      for (const w of wheels) w.rotation.z += rotDelta;
    }

    // Open loading ramp while waiting / loading, slam shut smoothly once driving away!
    const wantRampOpen = m.exitOpen && !driving ? 1 : 0;
    rampOpenLerp += (wantRampOpen - rampOpenLerp) * Math.min(1, dt * 8);
    rampPivot.rotation.x = -rampOpenLerp * Math.PI * 0.62;

    // Show & grow stacked treasure loot inside the cargo bed as the Thief loads it!
    if (loading) {
      lootMesh.visible = true;
      const sc = 0.25 + (m.escapeProgress / 100) * 0.75;
      lootMesh.scale.set(sc, sc, sc);
    } else if (driving) {
      lootMesh.visible = true;
      lootMesh.scale.set(1, 1, 1);
    } else {
      lootMesh.visible = false;
    }

    // Puff billowing white exhaust smoke behind the tailpipe as the getaway truck speeds off!
    for (let i = 0; i < puffs.length; i++) {
      const puff = puffs[i];
      if (!driving || !truckRoot.visible) {
        puff.visible = false;
        continue;
      }
      puff.visible = true;
      const age = (seconds * 2.4 + i / puffs.length) % 1;
      puff.position.set(m.truckX - 3.9 - age * 4.2, 0.56 + age * 1.15, truck.z + 0.82 + Math.sin(age * 6 + i) * 0.28);
      const sScale = 0.45 + age * 1.35;
      puff.scale.set(sScale, sScale, sScale);
    }
  }

  return {
    sync,
    dispose() {
      parent.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
