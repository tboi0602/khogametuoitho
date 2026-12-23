import { exterior, frontDoor } from "./cabin-exterior";
import type { MapId } from "../../../logic/maps";
import { furnishings } from "./furnishings";
import * as T from "three";
import { lodge, hunterSeat } from "../../../logic/forest";
import { shapes } from "../shapes";
export function cabin(map: MapId) {
  const group = new T.Group(),
    wood = shapes(),
    glow = shapes(),
    fire = shapes();
  group.position.set(lodge.x, 0, lodge.z);
  const timber = 0x633320,
    oak = 0x9a502c,
    trim = 0x482123;
  for (let i = 0; i < 16; i++) {
    const y = 0.14 + i * 0.28,
      c = [0xb57444, 0xa6643b, 0xa96a43, 0xb17040][i % 4];
    for (const s of [-1, 1]) {
      if (s === 1 && i < 11) {
        for (const edge of [-1, 1])
          wood.box(c, 2.5 * edge, y, 2.74, 2.6, 0.277, 0.26);
      } else wood.box(c, 0, y, 3 * s, 7.6, 0.28, 0.26);
      wood.box(c, s * 3.6, y, -0.16, 0.26, 0.28, 5.96);
    }
    wood.box(i % 2 ? oak : 0x884124, -3.38 + i * 0.45, 0, 0, 0.44, 0.12, 6);
  }
  for (const s of [-1, 1]) {
    for (const z of [-2.74, 2.74])
      wood.box(timber, 3.34 * s, 2, z, 0.32, 4, 0.36);
    wood.box(trim, 3.34 * s, 3.48, 0, 0.24, 0.24, 6);
    for (const z of [-3.18, -2.8]) {
      wood.box(trim, s * 2.17, 1.85, z, 1.6, 1.85, 0.14);
      for (const dx of [-1, 1])
        for (const dy of [-1, 1])
          glow.box(
            0xffcb79,
            s * 2.17 + dx * 0.34,
            1.85 + dy * 0.39,
            z + Math.sign(z + 3) * 0.09,
            0.6,
            0.7,
            0.06,
          );
    }
  }
  wood.box(timber, 0, 3.72, 0, 7.2, 0.22, 6);
  for (let z = -2; z <= 2; z += 2) wood.box(trim, 0, 3.52, z, 7.2, 0.3, 0.25);
  exterior(wood, glow, map);
  const chair = shapes(),
    panel = frontDoor();
  panel.position.set(-1.2, 0, 3);
  group.rotation.y = Math.PI;
  // Stone hearth and a carved mantel.
  wood.box(0x27151a, 0, 0.8, -2.55, 2, 1.55, 0.24);
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1])
      wood.box(
        [0x79605a, 0x554648, 0x9f7764][(i + 1) % 3],
        s * (i < 4 ? 1.06 : 0.63),
        0.28 + 0.35 * i,
        -2.47,
        i < 4 ? 0.48 : 1.24,
        0.33,
        0.72,
      );
  // Wedge-shaped stones framing the opening leave the flame visible.
  for (let i = 0; i < 11; i++) {
    const angle = ((i + 0.5) * Math.PI) / 11;
    wood.box(
      [0x976e5d, 0x82655b, 0xbd9072][i % 3],
      0.864 * Math.cos(angle),
      0.73 + 0.652 * Math.sin(angle),
      -2.035,
      0.32,
      0.209,
      0.18,
      0,
      angle,
    );
  }
  wood.box(timber, 0, 1.64, -2.4, 2.94, 0.19, 0.98);
  wood.box(0x59413e, 0, 0.16, -2.07, 2.88, 0.24, 1.32);
  for (let i = -3; i <= 3; i++) {
    wood.rod(trim, [i * 0.22, 0.28, -2.4], [-i * 0.17, 0.46, -1.81], 0.1);
    fire.gem(
      i % 2 ? 0xff610e : 0xffc434,
      i * 0.18,
      0.59,
      -2.17,
      0.43,
      0.74 + 0.32 * Math.cos(i * 4),
      0.39,
      0,
      0.23 * i,
    );
    fire.gem(0xffec8b, i * 0.17, 0.51, -1.98, 0.24, 0.43, 0.15);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (0.78 + i * 0.18),
        y = 1.93 + Math.sin(i * 5) * 0.11;
      wood.rod(0xffda95, [x, 1.72, -2.11], [x, y, -2.11], 0.062);
      glow.gem(0xffce50, x, y + 0.08, -2.11, 0.08, 0.18, 0.08);
    }
    // Bench and seated knees.
    wood.box(oak, s * 2.43, 0.67, -1.98, 1.35, 0.14, 0.67);
    for (const k of [-1, 1])
      wood.box(timber, s * 2.43 + k * 0.5, 0.34, -1.98, 0.13, 0.68, 0.51);
    chair.box(0x533634, s * 0.43, 0.59, 1.48, 0.12, 0.85, 1.07);
    chair.box(oak, s * 0.43, 0.99, 1.48, 0.18, 0.08, 1.07);
  }
  chair.box(0x6d2e2c, 0, 0.47, 1.47, 0.99, 0.22, 1);
  chair.box(0x592e23, 0, 0.54, 2.02, 1.03, 0.92, 0.2);
  chair.box(0x903436, 0, 0.64, 2.13, 0.84, 0.65, 0.052);
  for (const side of [-1, 1]) {
    chair.rod(
      0x864629,
      [side * 0.47, 0.1, 2.03],
      [side * 0.47, 1.06, 2.03],
      0.074,
    );
    chair.gem(0xd49040, side * 0.47, 1.08, 2.03, 0.16, 0.16, 0.16);
    chair.box(0xc78744, 0, 0.65, 2.164, 0.048, 0.41, 0.02, 0, side * 0.78);
    for (const y of [0.39, 0.9])
      chair.gem(0xdca559, side * 0.339, y, 2.162, 0.057, 0.057, 0.027);
  }
  chair.rod(0x995229, [-0.49, 1, 2.035], [0.49, 1, 2.035], 0.072);
  wood.box(0x812432, 0, 0.08, -0.16, 3.8, 0.025, 2.22);
  for (const s of [-1, 1]) {
    wood.box(0xf6a24f, 0, 0.1, s * 0.92 - 0.16, 3.6, 0.01, 0.065);
    for (let i = -4; i <= 4; i++)
      wood.box(0xe59149, i * 0.39, 0.1, s * 0.73 - 0.16, 0.14, 0.02, 0.14);
  }
  const embers = fire.mesh(),
    windows = glow.mesh();
  embers.material.emissive.setHex(0xff650a);
  windows.material.emissive.setHex(0xffac4b);
  const lamp = new T.PointLight(0xff8b32, 12, 7, 1.6);
  lamp.position.set(0, 1, -1.38);
  const seat = chair.mesh();
  seat.position.z = lodge.z - hunterSeat.z - 1.72;
  const decor = furnishings();
  group.add(decor.group);
  const barricadePlanks = [0, 1, 2].map((tier) => {
    const plank = shapes(true);
    const tone = [0x7e462a, 0x8e5130, 0x6f3c23][tier];
    const y = [0.95, 2.02, 1.48][tier];
    const roll = [0.04, -0.05, 0.38][tier];
    const width = tier === 2 ? 2.68 : 2.58;
    // Place heavy timber bars across both sides of the closed doorway.
    for (const z of [2.84, 3.16]) {
      plank.box(tone, 0, y, z, width, 0.22, 0.09, 0, roll);
      for (const sx of [-1.05, 1.05])
        plank.box(0x374045, sx, y + sx * Math.sin(roll) * 0.45, z + (z > 3 ? 0.05 : -0.05), 0.12, 0.12, 0.04);
    }
    const mesh = plank.mesh();
    mesh.visible = false;
    mesh.castShadow = false;
    return mesh;
  });
  const barricadeGroup = new T.Group();
  barricadeGroup.add(...barricadePlanks);
  const walls = wood.mesh();
  group.add(panel, seat, walls, windows, embers, lamp, barricadeGroup);
  let lastHit = -1;
  let shake = 0;
  let lastT = 0;
  return {
    group,
    seat,
    panel,
    walls,
    animate(
      t: number,
      open: boolean,
      dark = 0,
      barricade?: { hp: number; hit: number },
    ) {
      const dt = Math.min(0.08, Math.max(0, t - lastT));
      lastT = t;
      decor.animate(t);
      const hp = barricade?.hp ?? 0;
      const hit = barricade?.hit ?? 0;
      if (lastHit >= 0 && hit !== lastHit) shake = 0.36;
      lastHit = hit;
      shake = Math.max(0, shake - dt);
      const rattle = shake > 0 ? Math.sin(t * 78) * (shake / 0.36) : 0;
      panel.rotation.y += ((open ? -2.94 : 0) - panel.rotation.y) * 0.24;
      if (!open && shake > 0) panel.rotation.y += rattle * 0.032;
      barricadeGroup.visible = hp > 0;
      if (hp > 0) {
        barricadeGroup.position.x = rattle * 0.045;
        barricadeGroup.position.y = Math.abs(rattle) * 0.015;
        for (let i = 0; i < 3; i++) barricadePlanks[i].visible = i < hp;
      }
      lamp.intensity = 12 + dark * 5.2 + Math.sin(t * 15) + Math.cos(t * 9);
      windows.material.emissiveIntensity = 1 + dark * 0.55;
      embers.scale.y = 1 + Math.sin(t * 9) * 0.08;
    },
  };
}
