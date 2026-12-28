import * as T from "three";
import type { MuseumSpec } from "../../../../logic/solo/maps/museum";
import { ARCH_H, F1_H, ROOF_Y } from "../../../../logic/solo/maps/museum-heights";
import { DRAWERS, DRAWER_TRAVEL, searchPlaces, storagePieces, storeX } from "../../../../logic/solo/maps/museum-storage";
import type { MuseumView } from "../../../../logic/solo/museum/simulation";
import { solidShapes, type Shapes } from "../../solid-shapes";

function drawerModel() {
  const s = solidShapes();
  s.box("#613523", 1.46, 0.035, 0.54, 0, -0.13, -0.24);
  for (const x of [-0.71, 0.71]) s.box("#895437", 0.045, 0.24, 0.52, x, 0, -0.24);
  s.box("#a5623b", 1.5, 0.307, 0.09);
  s.box("#7c412a", 1.38, 0.225, 0.02, 0, 0, 0.049);
  s.box("#d89547", 0.42, 0.145, 0.03, 0, 0, 0.065);
  s.box("#fff1cb", 0.32, 0.07, 0.016, 0, 0.016, 0.087);
  s.box("#ffc364", 0.34, 0.05, 0.08, 0, -0.055, 0.115);
  s.box("#ead9b4", 1.14, 0.08, 0.36, 0, -0.07, -0.25);
  return s.mesh();
}

function goldKey() {
  const s = solidShapes();
  s.add(new T.TorusGeometry(0.15, 0.045, 8, 20), "#ffd040", 0, 0.2);
  s.box("#ffbc25", 0.075, 0.43, 0.07, 0, -0.13);
  for (const y of [-0.3, -0.18]) s.box("#ffe576", 0.17, 0.055, 0.07, 0.06, y);
  const key = s.mesh();
  key.material.emissive.set("#a05306");
  key.visible = false;
  return key;
}

export function createMuseumStorage(spec: MuseumSpec, solid: Shapes, decor: Shapes, parent: T.Group) {
  const { halfD } = spec;
  for (const part of storagePieces(spec)) {
    const [x,y,z] = part.at;
    const [w,h,d] = part.size;
    if (part.kind === "steel") {
      solid.box("#f5ebda", w,h,d, x,y,z);
      if (h === ROOF_Y) {
        decor.box("#6f442c", w,1.15,0.14, x,0.58,-halfD + 0.02);
        decor.box("#dca73b", w,0.12,0.18, x,1.18,-halfD + 0.03);
      }
    } else if (part.kind === "cargo") {
      solid.box("#48291e", w,h,d - 0.12, x,y,z - 0.06);
      decor.box("#97603d", 1.83,0.12,0.94, x,y + 0.76,z);
      decor.box("#bc874f", 1.74,0.06,0.88, x,y - 0.73,z);
      for (const side of [-1,1]) decor.box("#865432", 0.09,1.45,0.84, x+side*0.81,y,z);
      // An uneven stack of archival folders and a small brass paperweight.
      decor.box("#364f51", 0.68,0.08,0.52, x-0.28,y+0.86,z,0.1);
      decor.box("#e9c27e", 0.56,0.055,0.44, x-0.32,y+0.93,z,-0.14);
      decor.add(new T.SphereGeometry(0.11,10,6), "#dba34c", x+0.46,y+0.9,z);
    } else {
      solid.box(part.kind === "stone" ? "#88a49b" : part.kind === "roof" ? "#eee3c6" : "#ab7954", w,h,d, x,y,z);
    }
  }
  for (const side of [-1,1]) {
    const x = side * storeX(spec);
    const accent = side < 0 ? "#22685e" : "#93443b";
    // Archival pigeonholes, parcel labels and a brass rail above the two desks.
    const wallZ = -halfD - 6.62;
    decor.box("#563929", 7,0.24,0.14,x,0.12,wallZ);
    decor.box("#d7a652", 7,0.06,0.12,x,2.04,wallZ);
    decor.box("#563929", 5.8,0.1,0.48,x,2.32,wallZ + 0.15);
    for (let i = 0; i < 8; i++) {
      const cx = x - 2.45 + i * 0.7;
      const h = 0.38 + ((i + side) % 3) * 0.055;
      decor.box(i % 3 ? "#bb8351" : accent,0.62,h,0.4,cx,2.37 + h / 2,wallZ + 0.15);
      decor.box("#edcd89",0.65,0.055,0.42,cx,2.37 + h,wallZ + 0.15);
      decor.box("#fff0cd",0.23,0.12,0.02,cx,2.37 + h / 2,wallZ + 0.36);
    }
    decor.box(accent, 4.06,0.28,0.24, x,ARCH_H,-halfD);
    for (const sign of [-1,1]) {
      decor.box(accent,0.22,ARCH_H,0.22, x+sign*1.89,ARCH_H/2,-halfD);
      decor.box("#eabb5f",0.28,0.18,0.32, x+sign*1.89,ARCH_H-0.2,-halfD);
    }
    decor.box("#eabb5f",3.22,0.02,3.9,x,0.014,-halfD-3.1);
    decor.box(accent,3.01,0.02,3.68,x,0.031,-halfD-3.1);
    decor.box("#523f33",2.8,0.13,0.65,x,F1_H-0.09,-halfD-3.5);
    decor.box("#fff4cd",2.6,0.09,0.48,x,F1_H-0.18,-halfD-3.5);
  }
  const places = searchPlaces(spec);
  const rows = places.flatMap((p, index) => p.kind !== "cabinet" ? [] :
    Array.from({length: DRAWERS}, (_, drawer) => ({p, index, drawer, travel: 0})));
  const model = drawerModel();
  const drawers = new T.InstancedMesh(model.geometry, model.material, rows.length);
  drawers.frustumCulled = false;
  const key = goldKey();
  parent.add(drawers, key);
  const matrix = new T.Matrix4();
  const tint = new T.Color();
  const drawerY = (i: number) => 1.32 - i * 0.34;
  function sync(m: MuseumView, time: number, dt: number) {
    rows.forEach((row, i) => {
      const {p, index, drawer} = row;
      const bit = 1 << drawer;
      const target = m.gate.open[index] & bit ? DRAWER_TRAVEL : 0;
      row.travel = T.MathUtils.damp(row.travel, target, 14, dt);
      drawers.setMatrixAt(i, matrix.makeTranslation(p.x, p.y + drawerY(drawer), p.z + row.travel));
      drawers.setColorAt(i, tint.set(m.gate.checked[index] & bit ? "#8cdbcc" : "#ffffff"));
    });
    drawers.instanceMatrix.needsUpdate = true;
    if (drawers.instanceColor) drawers.instanceColor.needsUpdate = true;
    const show = m.gate.reveal;
    key.visible = !!show;
    if (show) {
      const p = places[show.index];
      key.position.set(p.x, p.y + (p.kind === "cabinet" ? drawerY(show.drawer) + 0.5 : 1.6) + 0.08 * Math.sin(time * 6),
        p.z + (p.kind === "cabinet" ? 0.62 : 0));
      key.rotation.y = time * 3;
    }
  }
  return {sync, dispose() {
    drawers.dispose();
    for (const mesh of [drawers, key]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }};
}
