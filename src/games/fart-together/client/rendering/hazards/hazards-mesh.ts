import * as T from "three";
import { gateEndpoints, geyserPhaseState, windmillAngle } from "../../../logic/physics";
import type { CourseData, FartTogetherView, GeyserDef } from "../../../logic/types";
import { clayMaterial } from "../clay-material";
import { WORLD_SCALE } from "../lighting";

export type Hazards3D = {
  group: T.Group;
  update(view: FartTogetherView, time: number): void;
  dispose(): void;
};

export function createHazards3D(course: CourseData): Hazards3D {
  const group = new T.Group();
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const redCapMat = clayMaterial({ color: "#ee3e50", roughness: 0.42 }, 0.24, true);
  const gillMat = clayMaterial({ color: "#f3d5a5", roughness: 0.78 }, 0.1);
  const creamMat = clayMaterial({ color: "#fff6e5", roughness: 0.62 }, 0.14);
  const barrelMat = clayMaterial({ color: "#c47a3e", roughness: 0.7 }, 0.14);
  const barrelDarkMat = clayMaterial({ color: "#8c5124", roughness: 0.76 }, 0.1);
  const ironMat = clayMaterial({ color: "#3d4b5e", roughness: 0.44, metalness: 0.38 }, 0.14);
  const brassMat = clayMaterial({ color: "#e8b339", roughness: 0.36, metalness: 0.42 }, 0.18);
  const spikeMat = clayMaterial({ color: "#ef3a48", roughness: 0.34, metalness: 0.2 }, 0.22);
  const gateSafeMat = clayMaterial({ color: "#f59e0b", roughness: 0.46 }, 0.18, true);
  const gateLethalMat = clayMaterial({ color: "#e11d48", emissive: "#9f1239", emissiveIntensity: 0.24, roughness: 0.38 }, 0.2);
  const woodPaddleMat = clayMaterial({ color: "#c9742a", roughness: 0.7 }, 0.14);
  const sailMat = clayMaterial({ color: "#fff8e8", roughness: 0.72, side: T.DoubleSide }, 0.14);
  const millRoofMat = clayMaterial({ color: "#c44b3b", roughness: 0.65 }, 0.16);
  const millStoneMat = clayMaterial({ color: "#9ba3ad", roughness: 0.82 }, 0.1);
  const chiliRedMat = clayMaterial({ color: "#ff263c", emissive: "#d91629", emissiveIntensity: 0.44, roughness: 0.28 }, 0.26, true);
  const chiliStemMat = clayMaterial({ color: "#2b9348", roughness: 0.52 }, 0.14);
  const goldGlowMat = new T.MeshBasicMaterial({ color: "#ffd166", transparent: true, opacity: 0.68, side: T.DoubleSide });
  const rippleMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide });
  const whirlMat = new T.MeshBasicMaterial({ color: "#e6faff", transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide });
  const whirlCoreMat = new T.MeshBasicMaterial({ color: "#0a3352", transparent: true, opacity: 0.72, depthWrite: false });
  const ventRockMat = clayMaterial({ color: "#4d5561", roughness: 0.88 }, 0.08);
  const geyserWaterMat = new T.MeshStandardMaterial({ color: "#bdf5ff", emissive: "#38bdf8", emissiveIntensity: 0.44, transparent: true, opacity: 0.84, roughness: 0.2 });
  const geyserSteamMat = new T.MeshStandardMaterial({ color: "#ff9b54", emissive: "#ff4800", emissiveIntensity: 0.68, transparent: true, opacity: 0.86, roughness: 0.3 });
  const geyserWarnSafeMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.68, side: T.DoubleSide, depthWrite: false });
  const geyserWarnLethalMat = new T.MeshBasicMaterial({ color: "#ff6b35", transparent: true, opacity: 0.78, side: T.DoubleSide, depthWrite: false });

  mats.push(
    redCapMat, gillMat, creamMat, barrelMat, barrelDarkMat, ironMat, brassMat, spikeMat,
    gateSafeMat, gateLethalMat, woodPaddleMat, sailMat, millRoofMat, millStoneMat,
    chiliRedMat, chiliStemMat, goldGlowMat, rippleMat, whirlMat, whirlCoreMat,
    ventRockMat, geyserWaterMat, geyserSteamMat, geyserWarnSafeMat, geyserWarnLethalMat,
  );

  // 1. Upgraded 3D Bumpers (detailed mushrooms with underside gills & ripple ring, riveted barrels, brass-collared mines)
  const spotGeo = new T.SphereGeometry(0.24, 10, 8);
  const rivetGeo = new T.SphereGeometry(0.06, 6, 6);
  geos.push(spotGeo, rivetGeo);

  const bobbingProps: Array<{ mesh: T.Group; phase: number; spin: boolean }> = [];

  for (let bi = 0; bi < course.bumpers.length; bi++) {
    const b = course.bumpers[bi];
    const r = b.radius * WORLD_SCALE;
    const bg = new T.Group();
    bg.position.set(b.x * WORLD_SCALE, 0, b.y * WORLD_SCALE);

    // Subtle shoreline water ripple ring around every floating obstacle
    const ripGeo = new T.RingGeometry(r * 0.92, r * 1.12, 22);
    ripGeo.rotateX(-Math.PI / 2);
    geos.push(ripGeo);
    const rip = new T.Mesh(ripGeo, rippleMat);
    rip.position.y = 0.05;
    bg.add(rip);

    if (b.kind === "mushroom") {
      const stemGeo = new T.CylinderGeometry(r * 0.44, r * 0.62, 1.08, 16);
      const gillGeo = new T.CylinderGeometry(r * 0.94, r * 0.44, 0.24, 16);
      const capGeo = new T.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
      geos.push(stemGeo, gillGeo, capGeo);

      const stem = new T.Mesh(stemGeo, creamMat);
      stem.position.y = 0.5;
      stem.castShadow = true;

      const gill = new T.Mesh(gillGeo, gillMat);
      gill.position.y = 0.92;

      const cap = new T.Mesh(capGeo, redCapMat);
      cap.position.y = 0.92;
      cap.scale.y = 0.74;
      cap.castShadow = true;
      bg.add(stem, gill, cap);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spot = new T.Mesh(spotGeo, creamMat);
        spot.position.set(Math.cos(a) * r * 0.68, 1.32, Math.sin(a) * r * 0.68);
        spot.scale.set(1.25, 0.75, 1.25);
        bg.add(spot);
      }
      const topSpot = new T.Mesh(spotGeo, creamMat);
      topSpot.position.set(0, 1.65, 0);
      topSpot.scale.set(1.35, 0.55, 1.35);
      bg.add(topSpot);
    } else if (b.kind === "barrel") {
      const cylGeo = new T.CylinderGeometry(r * 0.84, r * 0.92, 1.62, 16);
      const lidGeo = new T.CylinderGeometry(r * 0.72, r * 0.72, 0.08, 16);
      const bandGeo = new T.TorusGeometry(r * 0.91, 0.085, 8, 20);
      bandGeo.rotateX(Math.PI / 2);
      geos.push(cylGeo, lidGeo, bandGeo);

      const cyl = new T.Mesh(cylGeo, barrelMat);
      cyl.position.y = 0.72;
      cyl.castShadow = true;
      const lid = new T.Mesh(lidGeo, barrelDarkMat);
      lid.position.y = 1.54;
      const band1 = new T.Mesh(bandGeo, ironMat);
      band1.position.y = 0.44;
      const band2 = new T.Mesh(bandGeo, ironMat);
      band2.position.y = 1.1;
      bg.add(cyl, lid, band1, band2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rv = new T.Mesh(rivetGeo, brassMat);
        rv.position.set(Math.cos(a) * r * 0.96, 1.1, Math.sin(a) * r * 0.96);
        bg.add(rv);
      }
      bobbingProps.push({ mesh: bg, phase: bi * 1.3, spin: false });
    } else {
      // Detailed Naval Spike Mine with brass collars around every warning horn!
      const coreGeo = new T.IcosahedronGeometry(r * 0.84, 1);
      const collarGeo = new T.CylinderGeometry(r * 0.28, r * 0.32, 0.22, 8);
      const coneGeo = new T.ConeGeometry(r * 0.22, r * 0.74, 8);
      geos.push(coreGeo, collarGeo, coneGeo);

      const core = new T.Mesh(coreGeo, ironMat);
      core.position.y = 0.78;
      core.castShadow = true;
      bg.add(core);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const col = new T.Mesh(collarGeo, brassMat);
        col.position.set(Math.cos(a) * r * 0.76, 0.8, Math.sin(a) * r * 0.76);
        col.rotation.set(0, -a, -Math.PI / 2);

        const sp = new T.Mesh(coneGeo, spikeMat);
        sp.position.set(Math.cos(a) * r * 0.96, 0.8, Math.sin(a) * r * 0.96);
        sp.rotation.set(0, -a, -Math.PI / 2);
        bg.add(col, sp);
      }
      const topSp = new T.Mesh(coneGeo, spikeMat);
      topSp.position.set(0, 0.78 + r * 0.98, 0);
      bg.add(topSp);
      bobbingProps.push({ mesh: bg, phase: bi * 0.9, spin: true });
    }
    group.add(bg);
  }

  // 2. Swirling 3D Whirlpools
  const whirlGroups: Array<{ g: T.Group; spinDir: -1 | 1 }> = [];
  for (const w of course.whirlpools) {
    const r = w.radius * WORLD_SCALE;
    const wg = new T.Group();
    wg.position.set(w.x * WORLD_SCALE, 0.07, w.y * WORLD_SCALE);

    const coreGeo = new T.CircleGeometry(r * 0.42, 24);
    coreGeo.rotateX(-Math.PI / 2);
    geos.push(coreGeo);
    wg.add(new T.Mesh(coreGeo, whirlCoreMat));

    for (let ring = 0; ring < 3; ring++) {
      const inner = r * (0.26 + ring * 0.24);
      const ringGeo = new T.RingGeometry(inner, inner + 0.24, 24, 1, ring * 1.4, Math.PI * 1.4);
      ringGeo.rotateX(-Math.PI / 2);
      geos.push(ringGeo);
      wg.add(new T.Mesh(ringGeo, whirlMat));
    }
    group.add(wg);
    whirlGroups.push({ g: wg, spinDir: w.spinDir });
  }

  // 3. Detailed 3D Geyser Vents & Swirling Water/Steam Columns
  const geyserRigList: Array<{ def: GeyserDef; ring: T.Mesh; column: T.Mesh; cap: T.Mesh }> = [];
  const geyserColGeo = new T.CylinderGeometry(0.62, 1.05, 5.4, 14);
  const geyserCapGeo = new T.IcosahedronGeometry(1.18, 2);
  geos.push(geyserColGeo, geyserCapGeo);
  for (const gy of course.geysers) {
    const r = gy.radius * WORLD_SCALE;
    const gGroup = new T.Group();
    gGroup.position.set(gy.x * WORLD_SCALE, 0.08, gy.y * WORLD_SCALE);

    const ventGeo = new T.TorusGeometry(r * 0.52, 0.26, 8, 16);
    ventGeo.rotateX(Math.PI / 2);
    const rGeo = new T.RingGeometry(r * 0.65, r * 0.96, 24);
    rGeo.rotateX(-Math.PI / 2);
    geos.push(ventGeo, rGeo);

    const vent = new T.Mesh(ventGeo, ventRockMat);
    vent.position.y = 0.02;
    const ring = new T.Mesh(rGeo, gy.lethal ? geyserWarnLethalMat : geyserWarnSafeMat);

    const colMat = gy.lethal ? geyserSteamMat : geyserWaterMat;
    const column = new T.Mesh(geyserColGeo, colMat);
    column.position.y = 2.7;
    column.visible = false;

    const cap = new T.Mesh(geyserCapGeo, colMat);
    cap.position.y = 5.4;
    cap.visible = false;

    gGroup.add(vent, ring, column, cap);
    group.add(gGroup);
    geyserRigList.push({ def: gy, ring, column, cap });
  }

  // 4. Upgraded Sliding 3D Gates with Riverside Anchor Pillars, Overhead Rail & Lethal 3D Spikes!
  const gatePostGeo = new T.CylinderGeometry(0.38, 0.48, 3.6, 10);
  const gateCapGeo = new T.SphereGeometry(0.46, 10, 8);
  const gateSpikeGeo = new T.ConeGeometry(0.24, 0.68, 6);
  geos.push(gatePostGeo, gateCapGeo, gateSpikeGeo);

  const gateMeshes: Array<{ def: CourseData["gates"][number]; bar: T.Group }> = [];
  for (const g of course.gates) {
    const barLen = g.barHalfLength * 2 * WORLD_SCALE;
    const thick = g.thickness * 2 * WORLD_SCALE;
    const railSpan = (g.amplitude + g.barHalfLength) * 2 * WORLD_SCALE + 1.4;

    // Stationary riverside anchor frame + track rail so the gate looks mechanically grounded!
    const frame = new T.Group();
    frame.position.set(g.x * WORLD_SCALE, 0, g.y * WORLD_SCALE);
    frame.rotation.y = -g.axisAngle;
    const railGeo = new T.CylinderGeometry(0.08, 0.08, railSpan, 8);
    railGeo.rotateZ(Math.PI / 2);
    geos.push(railGeo);
    const rail = new T.Mesh(railGeo, ironMat);
    rail.position.y = 2.65;
    frame.add(rail);
    for (const side of [-1, 1]) {
      const post = new T.Mesh(gatePostGeo, ironMat);
      post.position.set(side * (railSpan * 0.5), 1.8, 0);
      post.castShadow = true;
      const cap = new T.Mesh(gateCapGeo, g.lethal ? spikeMat : brassMat);
      cap.position.set(side * (railSpan * 0.5), 3.65, 0);
      frame.add(post, cap);
    }
    group.add(frame);

    // Moving striped hazard beam with hanging hangers & 3D warning spikes on lethal gates
    const barGroup = new T.Group();
    const beamGeo = new T.BoxGeometry(barLen, 1.55, thick);
    const hangerGeo = new T.BoxGeometry(0.26, 1.15, 0.26);
    geos.push(beamGeo, hangerGeo);
    const beam = new T.Mesh(beamGeo, g.lethal ? gateLethalMat : gateSafeMat);
    beam.position.y = 0.84;
    beam.castShadow = true;
    barGroup.add(beam);

    for (const hx of [-barLen * 0.32, barLen * 0.32]) {
      const hanger = new T.Mesh(hangerGeo, ironMat);
      hanger.position.set(hx, 2.1, 0);
      barGroup.add(hanger);
    }

    const stripes = Math.max(2, Math.floor(barLen / 1.35));
    const stripeGeo = new T.BoxGeometry(0.42, 1.6, thick + 0.09);
    geos.push(stripeGeo);
    for (let s = 0; s < stripes; s++) {
      const st = new T.Mesh(stripeGeo, creamMat);
      st.position.set(-barLen * 0.42 + (s / Math.max(1, stripes - 1)) * barLen * 0.84, 0.84, 0);
      barGroup.add(st);
    }

    if (g.lethal) {
      const spCount = Math.max(3, Math.floor(barLen / 1.1));
      for (let i = 0; i < spCount; i++) {
        const sx = -barLen * 0.4 + (i / Math.max(1, spCount - 1)) * barLen * 0.8;
        for (const sideZ of [-1, 1]) {
          const sp = new T.Mesh(gateSpikeGeo, spikeMat);
          sp.position.set(sx, 0.88, sideZ * (thick * 0.5 + 0.26));
          sp.rotation.x = sideZ * Math.PI * 0.5;
          barGroup.add(sp);
        }
      }
    }

    barGroup.rotation.y = -g.axisAngle;
    group.add(barGroup);
    gateMeshes.push({ def: g, bar: barGroup });
  }

  // 5. Upgraded Giant 3D River Windmills (stone-wood tower hub + shingled conical roof + canvas sails!)
  const millGroups: Array<{ def: CourseData["windmills"][number]; rotor: T.Group }> = [];
  for (const m of course.windmills) {
    const mg = new T.Group();
    mg.position.set(m.x * WORLD_SCALE, 0, m.y * WORLD_SCALE);

    const towerGeo = new T.CylinderGeometry(0.92, 1.28, 3.2, 12);
    const roofGeo = new T.ConeGeometry(1.48, 1.45, 12);
    geos.push(towerGeo, roofGeo);
    const tower = new T.Mesh(towerGeo, millStoneMat);
    tower.position.y = 1.55;
    tower.castShadow = true;
    const roof = new T.Mesh(roofGeo, millRoofMat);
    roof.position.y = 3.78;
    roof.castShadow = true;
    mg.add(tower, roof);

    const rotor = new T.Group();
    rotor.position.y = 1.05;
    const halfLen = m.bladeLength * WORLD_SCALE;
    const thickness = m.bladeRadius * 2 * WORLD_SCALE;
    const sparGeo = new T.BoxGeometry(halfLen * 2, 0.55, thickness * 0.72);
    const sailGeo = new T.BoxGeometry(halfLen * 0.78, 1.15, thickness * 0.24);
    geos.push(sparGeo, sailGeo);

    for (let k = 0; k < 2; k++) {
      const spar = new T.Mesh(sparGeo, woodPaddleMat);
      spar.rotation.y = k * (Math.PI / 2);
      spar.castShadow = true;
      rotor.add(spar);

      for (const dir of [-1, 1]) {
        const sail = new T.Mesh(sailGeo, sailMat);
        const dist = halfLen * 0.56 * dir;
        if (k === 0) {
          sail.position.set(dist, 0.22, thickness * 0.36 * dir);
        } else {
          sail.rotation.y = Math.PI / 2;
          sail.position.set(thickness * 0.36 * dir, 0.22, dist);
        }
        sail.castShadow = true;
        rotor.add(sail);
      }
    }
    mg.add(rotor);

    group.add(mg);
    millGroups.push({ def: m, rotor });
  }

  // 6. Floating Glossy 3D Red Chilis (Turbo Pickups!)
  const chiliBodyGeo = new T.CapsuleGeometry(0.36, 0.78, 8, 14);
  const chiliStemGeo = new T.CylinderGeometry(0.06, 0.1, 0.4, 6);
  const haloGeo = new T.RingGeometry(0.78, 1.04, 24);
  haloGeo.rotateX(-Math.PI / 2);
  geos.push(chiliBodyGeo, chiliStemGeo, haloGeo);

  const chiliMap = new Map<string, T.Group>();
  for (const c of course.chilis) {
    const cg = new T.Group();
    cg.position.set(c.x * WORLD_SCALE, 0.98, c.y * WORLD_SCALE);
    const body = new T.Mesh(chiliBodyGeo, chiliRedMat);
    body.rotation.z = 0.42;
    body.castShadow = true;
    const stem = new T.Mesh(chiliStemGeo, chiliStemMat);
    stem.position.set(-0.26, 0.58, 0);
    stem.rotation.z = 0.52;
    const halo = new T.Mesh(haloGeo, goldGlowMat);
    halo.position.y = -0.84;
    cg.add(body, stem, halo);
    group.add(cg);
    chiliMap.set(c.id, cg);
  }

  // 7. Articulated Plush-Yet-Fierce 3D River Crocodile (armored scutes, dual fang rows, flippers, slit eyes & foam wake!)
  const crocRoot = new T.Group();
  crocRoot.visible = false;
  const crocGreenMat = clayMaterial({ color: "#32ab58", roughness: 0.5 }, 0.22, true);
  const crocBellyMat = clayMaterial({ color: "#b6e378", roughness: 0.65 }, 0.14);
  const crocDarkMat = clayMaterial({ color: "#1a6633", roughness: 0.62 }, 0.14);
  const crocMouthMat = clayMaterial({ color: "#e11d48", roughness: 0.42 }, 0.12);
  const crocEyeMat = new T.MeshStandardMaterial({ color: "#fef08a", emissive: "#eab308", emissiveIntensity: 0.55 });
  const slitMat = clayMaterial({ color: "#101820", roughness: 0.25 }, 0.08);
  const toothMat = clayMaterial({ color: "#ffffff", roughness: 0.28 }, 0.14);
  mats.push(crocGreenMat, crocBellyMat, crocDarkMat, crocMouthMat, crocEyeMat, slitMat, toothMat);

  const cBodyGeo = new T.CapsuleGeometry(0.76, 1.65, 10, 14);
  cBodyGeo.rotateZ(Math.PI / 2);
  const cTailGeo = new T.ConeGeometry(0.66, 2.95, 8);
  cTailGeo.rotateZ(Math.PI / 2);
  const cJawGeo = new T.BoxGeometry(1.9, 0.34, 1.12);
  const cToothGeo = new T.ConeGeometry(0.09, 0.26, 6);
  const cEyeGeo = new T.SphereGeometry(0.24, 12, 10);
  const cSlitGeo = new T.BoxGeometry(0.06, 0.24, 0.08);
  const cRidgeGeo = new T.ConeGeometry(0.22, 0.4, 5);
  const cFlipperGeo = new T.SphereGeometry(0.32, 10, 8);
  const cWakeGeo = new T.BoxGeometry(2.4, 0.06, 0.35);
  geos.push(cBodyGeo, cTailGeo, cJawGeo, cToothGeo, cEyeGeo, cSlitGeo, cRidgeGeo, cFlipperGeo, cWakeGeo);

  const cBody = new T.Mesh(cBodyGeo, crocGreenMat);
  cBody.position.set(0, 0.38, 0);
  cBody.scale.set(1, 0.72, 1.06);
  cBody.castShadow = true;
  crocRoot.add(cBody);

  // Armored dorsal scutes along back
  for (const sx of [-0.9, -0.35, 0.2, 0.68]) {
    for (const sz of [-0.34, 0.34]) {
      const r = new T.Mesh(cRidgeGeo, crocDarkMat);
      r.position.set(sx, 0.9, sz);
      crocRoot.add(r);
    }
  }

  // Swimming side flippers
  for (const fx of [-0.45, 0.55]) {
    for (const fz of [-0.88, 0.88]) {
      const fl = new T.Mesh(cFlipperGeo, crocDarkMat);
      fl.position.set(fx, 0.26, fz);
      fl.scale.set(1.2, 0.45, 0.9);
      crocRoot.add(fl);
    }
  }

  // White V-wake foam behind croc
  for (const side of [-1, 1]) {
    const wk = new T.Mesh(cWakeGeo, rippleMat);
    wk.position.set(-1.3, 0.05, side * 1.1);
    wk.rotation.y = side * 0.42;
    crocRoot.add(wk);
  }

  const crocTailPivot = new T.Group();
  crocTailPivot.position.set(-1.2, 0.36, 0);
  const cTail = new T.Mesh(cTailGeo, crocDarkMat);
  cTail.position.set(-1.35, 0, 0);
  cTail.castShadow = true;
  crocTailPivot.add(cTail);
  crocRoot.add(crocTailPivot);

  const lowerJaw = new T.Mesh(cJawGeo, crocMouthMat);
  lowerJaw.position.set(1.9, 0.24, 0);
  crocRoot.add(lowerJaw);

  // Lower jaw upward-pointing fangs
  for (const tx of [1.55, 2.05, 2.55]) {
    for (const tz of [-0.45, 0.45]) {
      const tooth = new T.Mesh(cToothGeo, toothMat);
      tooth.position.set(tx, 0.46, tz);
      crocRoot.add(tooth);
    }
  }

  const crocUpperJawPivot = new T.Group();
  crocUpperJawPivot.position.set(1.08, 0.56, 0);
  const upperJaw = new T.Mesh(cJawGeo, crocGreenMat);
  upperJaw.position.set(0.86, 0.08, 0);
  upperJaw.castShadow = true;
  crocUpperJawPivot.add(upperJaw);

  for (const tx of [0.42, 0.9, 1.38]) {
    for (const tz of [-0.48, 0.48]) {
      const tooth = new T.Mesh(cToothGeo, toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(tx, -0.14, tz);
      crocUpperJawPivot.add(tooth);
    }
  }
  crocRoot.add(crocUpperJawPivot);

  for (const ez of [-0.44, 0.44]) {
    const eye = new T.Mesh(cEyeGeo, crocEyeMat);
    eye.position.set(0.96, 0.94, ez);
    const slit = new T.Mesh(cSlitGeo, slitMat);
    slit.position.set(0.19, 0, ez > 0 ? 0.05 : -0.05);
    eye.add(slit);
    crocRoot.add(eye);
  }
  group.add(crocRoot);

  return {
    group,
    update(view, time) {
      for (const bp of bobbingProps) {
        bp.mesh.position.y = Math.sin(time * 3.1 + bp.phase) * 0.09;
        if (bp.spin) bp.mesh.rotation.y = time * 0.7 + bp.phase;
      }
      for (const wg of whirlGroups) {
        wg.g.rotation.y = -time * 2.8 * wg.spinDir;
      }
      for (const gy of geyserRigList) {
        const phase = geyserPhaseState(gy.def, view.elapsed);
        if (phase.state === "idle") {
          gy.ring.scale.set(0.5, 1, 0.5);
          gy.column.visible = false;
          gy.cap.visible = false;
        } else if (phase.state === "warning") {
          const pulse = 0.72 + phase.intensity * 0.35 + Math.sin(time * 26) * 0.08;
          gy.ring.scale.set(pulse, 1, pulse);
          gy.column.visible = false;
          gy.cap.visible = false;
        } else {
          gy.ring.scale.set(1.15, 1, 1.15);
          gy.column.visible = true;
          gy.cap.visible = true;
          const hScale = Math.max(0.15, phase.intensity);
          gy.column.scale.set(0.8 + phase.intensity * 0.35, hScale, 0.8 + phase.intensity * 0.35);
          gy.column.position.y = 2.7 * hScale;
          gy.column.rotation.y = time * 8;
          gy.cap.position.y = 5.4 * hScale;
          gy.cap.scale.set(0.9 + phase.intensity * 0.55, 0.65, 0.9 + phase.intensity * 0.55);
          gy.cap.rotation.y = -time * 6;
        }
      }
      for (const item of gateMeshes) {
        const { cx, cy } = gateEndpoints(item.def, view.elapsed);
        item.bar.position.set(cx * WORLD_SCALE, 0, cy * WORLD_SCALE);
      }
      for (const item of millGroups) {
        item.rotor.rotation.y = -windmillAngle(item.def, view.elapsed);
      }
      for (const [id, cg] of chiliMap) {
        const visible = !view.takenChilis.includes(id);
        cg.visible = visible;
        if (visible) {
          cg.rotation.y = time * 2.5;
          cg.position.y = 0.98 + Math.sin(time * 4.5 + cg.position.x) * 0.22;
        }
      }

      const { croc } = view;
      crocRoot.visible = croc.active;
      if (croc.active) {
        crocRoot.position.set(croc.x * WORLD_SCALE, 0.08 + Math.sin(time * 6) * 0.06, croc.y * WORLD_SCALE);
        crocRoot.rotation.y = -croc.angle;
        crocTailPivot.rotation.y = Math.sin(croc.tailPhase) * 0.44;
        const jawOpen =
          croc.snapAnim > 0
            ? Math.sin((croc.snapAnim / 0.45) * Math.PI) * 0.68
            : 0.1 + Math.max(0, Math.sin(time * 7)) * 0.18;
        crocUpperJawPivot.rotation.z = jawOpen;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
