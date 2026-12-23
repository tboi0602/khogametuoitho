import { frozenLakes } from "./terrain/ice";
import { lakes } from "../../../logic/landforms";
import { cliffs } from "./terrain/cliffs";
import { basin } from "./water-surface";
import { seasons } from "./seasons";
import * as T from "three";
import {
  decks,
  mangroveDecks,
  mangroveStream,
  rails,
  stream,
  depth,
} from "../../../logic/water";
import { shapes } from "../shapes";
import type { MapId } from "../../../logic/maps";
export function valley(map: MapId) {
  const group = new T.Group(),
    banks = shapes(),
    glint = shapes();
  const water =
    map === "glow"
      ? 0x297c9e
      : map === "cove"
        ? 0x06cfc2
        : map === "mangrove"
          ? 0x1b7a6e
          : 0x36adbb;
  const bank =
    map === "snow" ? 0xdfeefd : map === "mangrove" ? 0x6b563e : 0xd9bd88;
  group.add(cliffs(map));
  const { floor, sheet, clock } = basin(seasons[map].ground, water, bank, map);
  if (map === "snow" || map === "canyon") {
    group.add(floor);
    sheet.geometry.dispose();
    sheet.material.dispose();
    if (map === "snow") group.add(frozenLakes());
    return {
      group,
      floor,
      animate(_t: number) {
        void _t;
      },
    };
  }
  group.add(floor, sheet);
  if (map === "oak" || map === "mangrove")
    for (let i = 0; i <= 168; i++) {
      const x = i * 0.5 - 42,
        z = map === "oak" ? stream(x) : mangroveStream(x);

      if (i % 3 === 0)
        glint.box(
          0xc4ffff,
          x,
          0.073,
          z + 0.86 * Math.cos(i),
          0.29 + 0.16 * Math.sin(i),
          0.008,
          0.043,
        );
    }
  for (const l of lakes[map]) {
    for (let i = 0; i < 45; i++) {
      const a = i * 2.4,
        x = l.x + l.rx * Math.cos(a),
        z = l.z + l.rz * Math.sin(a);
      if (depth({ x, z }, map) > 0.1) continue;
      glint.box(
        0xccffff,
        l.x + (x - l.x) * 0.78,
        0.08,
        l.z + (z - l.z) * 0.7,
        0.64,
        0.01,
        0.06,
      );
      if (i % 3 === 0) banks.gem(0x617580, x, 0.13, z, 0.85, 0.56, 0.72);
      else
        for (let k = 0; k < 3; k++)
          banks.rod(
            map === "mangrove" ? 0x4d7e34 : 0x779936,
            [x + 0.09 * k, 0.03, z],
            [
              x + 0.16 * k,
              (map === "mangrove" ? 0.92 : 0.56) + 0.23 * Math.sin(i + k),
              z + 0.12,
            ],
            0.036,
            0.01,
          );
      // Floating lily pads on mangrove tidal pools (baked into banks mesh = 0 extra draw calls).
      if (map === "mangrove" && i % 4 === 0) {
        const lx = l.x + (x - l.x) * 0.68;
        const lz = l.z + (z - l.z) * 0.68;
        banks.box(0x3a8744, lx, 0.055, lz, 0.66, 0.02, 0.66, 0, 0);
        if (i % 8 === 0) banks.gem(0xff9fbe, lx, 0.11, lz, 0.18, 0.12, 0.18);
      }
    }
  }
  if (map === "oak" || map === "mangrove")
    for (const { x, z, halfWidth, height, halfLength } of map === "oak"
      ? decks
      : mangroveDecks) {
      const plankA = map === "mangrove" ? 0x876246 : 0xa96738,
        plankB = map === "mangrove" ? 0x9b7454 : 0xbd8052,
        ramp = map === "mangrove" ? 0x76543b : 0x99603d;
      for (const side of [-1, 1])
        banks.box(
          ramp,
          x,
          height / 2 - 0.04,
          z + side * (halfLength + 0.325),
          halfWidth * 2,
          0.08,
          Math.hypot(0.65, height),
          side * Math.atan2(height, 0.65),
        );
      for (let i = -9; i <= 9; i++)
        banks.box(
          i % 2 ? plankA : plankB,
          x,
          height - 0.07,
          z + 0.35 * i,
          halfWidth * 2,
          0.14,
          0.335,
        );
      if (map === "mangrove") {
        // Low corner pilings keep deer-height sightlines open across the creek.
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            banks.rod(
              0x533c2b,
              [x + sx * (halfWidth + 0.06), -0.9, z + sz * (halfLength - 0.3)],
              [x + sx * (halfWidth + 0.06), height + 0.28, z + sz * (halfLength - 0.3)],
              0.095,
            );
      }
    }
  if (map === "oak")
    for (const { x, z, halfWidth, halfLength, posts, postRadius } of rails) {
      for (const offset of posts)
        banks.rod(
          0x633826,
          [x, -1, z + offset],
          [x, 0.96, z + offset],
          postRadius,
        );
      banks.box(0x935132, x, 0.84, z, halfWidth * 2, 0.12, halfLength * 2);
    }
  const ripples = glint.mesh();
  ripples.material.transparent = true;
  ripples.renderOrder = 2;
  group.add(banks.mesh(), ripples);
  return {
    group,
    floor,
    animate(t: number) {
      clock.value = t;
      ripples.position.x = 0.21 * Math.sin(t * 1.6);
      ripples.material.opacity = 0.55 + 0.22 * Math.cos(t * 2);
    },
  };
}
