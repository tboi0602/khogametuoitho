import * as T from "three";
import type { Scenery } from "../../scenery";

/**
 * Architectural lighting fixtures & emissive bulbs for all 8 Mansion rooms:
 * - Warm candle bulbs inside the 3 Banquet Hall chandeliers & corridor brass sconces
 * - Twin crisp white fluorescent tube fixtures in Upper Red Laundry
 * - Central dome lamp + warm corner floor lamp in Blue Parlor
 * - Bright cool overhead fixtures in Emerald Restroom & dim tubes in Industrial Kitchen
 * - Green banker's lamp glows & pendant brass fixture in Grand Oak Library
 * - Caged industrial drop bulbs in Brick Warehouse
 */
export function mansionFixtures(room: T.Group, props: Scenery) {
  const { box, add, beam, glow } = props;
  const brass = 0xdba84b;
  const iron = 0x2c3035;
  const fixtureWhite = 0xdfe6ea;

  // 1. Banquet Hall: 3 crystal chandelier candle rings + mounting chains
  for (const [cx, cz] of [
    [-3.5, -11.5],
    [1.5, -11.5],
    [4.8, -7.8],
  ]) {
    beam([cx, 7.6, cz], [cx, 7.05, cz], 0.032, brass, "brass");
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      glow([cx + Math.cos(a) * 0.56, 6.26, cz + Math.sin(a) * 0.56], 0.085, 0xfff3d4, 0xffd178);
    }
    glow([cx, 5.95, cz], 0.14, 0xfff5dc, 0xffd888);
  }

  // Banquet Hall & Green Corridor warm gilded wall sconces
  const sconce = (x: number, y: number, z: number, nx: number, nz: number) => {
    box(x + nx * 0.04, y, z + nz * 0.04, 0.16, 0.24, 0.16, brass, "brass");
    beam([x + nx * 0.06, y - 0.02, z + nz * 0.06], [x + nx * 0.22, y + 0.08, z + nz * 0.22], 0.018, brass, "brass");
    glow([x + nx * 0.22, y + 0.18, z + nz * 0.22], 0.095, 0xfff2cc, 0xffcf72);
  };
  // Banquet east & west upper sconces + south hallway wall
  for (const z of [-13.5, -5.2]) sconce(7.88, 5.2, z, -1, 0);
  for (const z of [-13.5, -6.5]) sconce(-7.88, 5.2, z, 1, 0);
  // Green Damask Corridor sconces along north & south walls
  for (const x of [-12.5, -5.2, 4.6, 9.6, 14.5]) sconce(x, 2.45, -0.88, 0, 1);
  for (const x of [-9.0, -5.0, 2.2, 10.6]) sconce(x, 2.45, 3.88, 0, -1);

  // Emissive fluorescent tube helper (crisp white linear strip)
  const tubeMat = new T.MeshStandardMaterial({
    color: 0xf4faff,
    emissive: 0xdff2ff,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  });
  const addTube = (x: number, y: number, z: number, len: number, alongZ = false) => {
    box(x, y + 0.045, z, alongZ ? 0.18 : len + 0.08, 0.05, alongZ ? len + 0.08 : 0.18, fixtureWhite, "metal");
    const tube = new T.Mesh(
      new T.BoxGeometry(alongZ ? 0.08 : len, 0.045, alongZ ? len : 0.08),
      tubeMat,
    );
    tube.position.set(x, y, z);
    room.add(tube);
  };

  // 2. Red Laundry: twin ceiling fluorescent strips on dark wood ceiling (y = 6.95)
  addTube(-11.4, 6.92, 1.55, 2.2, false);
  addTube(-5.4, 6.92, 1.55, 2.2, false);

  // 3. Blue Parlor: octagonal/round glowing dome light + warm corner floor lamp
  add(new T.CylinderGeometry(0.42, 0.48, 0.09, 12), 12, 6.14, -8.5, brass, "brass");
  glow([12, 6.02, -8.5], 0.34, 0xfff8ea, 0xffe5b0);
  // Floor lamp in parlor north-east corner (under loft stairs / corner glow)
  add(new T.CylinderGeometry(0.22, 0.26, 0.06, 12), 14.2, 0.03, -13.5, brass, "brass");
  add(new T.CylinderGeometry(0.028, 0.032, 1.72, 10), 14.2, 0.89, -13.5, brass, "brass");
  add(new T.CylinderGeometry(0.22, 0.34, 0.36, 14), 14.2, 1.88, -13.5, 0xf28d3b, "fabric");
  glow([14.2, 1.82, -13.5], 0.14, 0xffd599, 0xff9838);

  // 4. Emerald Restroom: clean twin white ceiling tubes
  addTube(-12.0, 3.74, 7.2, 2.1, false);
  addTube(-12.0, 3.74, 11.2, 2.1, false);

  // 5. Industrial Kitchen: cool dim sterile fluorescent strips
  addTube(-12.0, 3.74, -12.0, 2.3, true);
  addTube(-12.0, 3.74, -4.8, 2.3, true);

  // 6. Grand Oak Library: overhead brass pendant + warm green banker's desk lamp glows
  beam([-2.0, 4.18, 9.0], [-2.0, 3.65, 9.0], 0.025, brass, "brass");
  add(new T.CylinderGeometry(0.32, 0.56, 0.22, 16), -2.0, 3.55, 9.0, brass, "brass");
  glow([-2.0, 3.42, 9.0], 0.16, 0xffebb8, 0xffbe5c);
  for (const tx of [-5.2, 1.2]) {
    for (const lz of [7.9, 9.7]) {
      glow([tx, 1.15, lz], 0.075, 0xc9ffd0, 0x5be36c);
    }
  }

  // 7. Brick Storage Warehouse: caged industrial hanging drop lights
  for (const [wx, wz] of [
    [9.5, 9.0],
    [13.5, 11.5],
    [7.2, 6.2],
  ]) {
    beam([wx, 4.38, wz], [wx, 3.92, wz], 0.016, iron, "metal");
    add(new T.CylinderGeometry(0.08, 0.24, 0.14, 12), wx, 3.88, wz, iron, "metal");
    glow([wx, 3.76, wz], 0.1, 0xffe8c2, 0xffc670);
  }
}
