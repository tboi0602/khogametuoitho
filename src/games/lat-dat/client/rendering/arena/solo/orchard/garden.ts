import * as T from "three";
import type { Arena } from "../../../../../logic/solo/maps/arena";
import type { SoloView } from "../../../../../logic/solo/snapshot";
import { orchardDog } from "../../../characters/orchard-dog/body";
import { BEAM_ANGLE, BEAM_LENGTH, FARMHOUSE } from "../../../../../logic/solo/maps/orchard";
import { solidShapes, type Shapes } from "../../../solid-shapes";
import { freeze } from "../../../static-layer";
import { fruitClusters } from "./fruit";
import { boundaryShrubs, grassTuft, coconutPalms, mangoGrove, gardenShrubs } from "./grove";
import { porchFlag } from "./flag";
import { courtyard, farmhouse, gateways } from "./homestead";
import { chickenCoop } from "./coop";
import { canal, footbridge } from "./canal";

function ground(s: Shapes, decor: Shapes, arena: Arena) {
  for (const {
    kind,
    at: [x, y, z],
    size: [w, h, d],
  } of arena.pieces) {
    if (kind === "grass") {
      s.box("#b36e37", w, h - 0.12, d, x, y - 0.06, z);
      s.box("#92c451", w, 0.14, d, x, -0.07, z);
      for (let i = 0; i < Math.floor((w * d) / 5); i++) {
        const u = x + (w / 2 - 0.67) * Math.cos(i * 2.472),
          v = z + (d / 2 - 0.36) * Math.sin(i * 0.345);
        decor.add(
          new T.CircleGeometry(0.4 + (i % 6) * 0.077, 7).rotateX(-Math.PI / 2).scale(1, 1, 0.6),
          ["#9cc94d", "#88bd47", "#afd257"][i % 3],
          u,
          0.006 + (i % 4) * 0.002,
          v,
        );
        if (i % 2 && Math.abs(u) > 1.1 && !(Math.abs(u) < 4.2 && (v > 17 || (v > -2 && v < 6))))
          grassTuft(decor, u, v, i);
      }
    } else if (kind === "stone") {
      boundaryShrubs(s, x, z, w, d);
    } else if (kind === "girder") {
      const across = w > d,
        span = Math.max(w, d);
      const n = Math.ceil(span / 0.29);
      for (let j = 0; j < n; j++) {
        const t = span * ((j + 0.5) / n - 0.5);
        s.add(
          new T.CylinderGeometry(0.113, 0.122, h + (j % 3) * 0.015, 6),
          j % 2 ? "#c28a40" : "#dda754",
          x + (across ? t : 0),
          y,
          z + (across ? 0 : t),
        );
      }
      for (const height of [h * 0.26, h * 0.78])
        s.box("#895126", across ? w : 0.27, 0.094, across ? 0.27 : d, x, height, z);
    } else if (kind === "timber" && z === 10) footbridge(s, x, w);
    else if (kind === "timber" || kind === "step") {
      for (let i = 0; i < 7; i++)
        s.box(i % 2 ? "#cc8543" : "#ad602e", w, h, d / 7 - 0.02, x, y, z + ((i - 3) * d) / 7);
      s.box("#80432a", w, 0.13, 0.1, x, y, z + d / 2);
    } else if (kind === "pillar" && w < 0.2) s.box("#754224", w, h, d, x, y, z);
  }
  for (let i = 0; i < 14; i++) decor.box("#af6731", 0.45, 0.08, 2.95, (i - 6.5) * 0.47, 0.026, 18.74);
}

function country(s: Shapes, half: number) {
  for (let i = 0; i < 35; i++) {
    const a = i * 2.4,
      x = Math.sin(a),
      z = Math.cos(a);
    const radius = (half + 19) / Math.max(Math.abs(x), Math.abs(z));
    s.add(
      new T.SphereGeometry(1, 16, 4, 0, 2 * Math.PI, 0, Math.PI / 2).scale(18, 8 + (i % 7), 13),
      i % 2 ? "#73ad93" : "#95c49a",
      x * radius,
      -1,
      z * radius,
    );
    if (z > 0.1)
      s.add(
        new T.SphereGeometry(1, 12, 4, 0, 2 * Math.PI, 0, Math.PI / 2).scale(6, 4 + (i % 4), 6),
        i % 2 ? "#45895a" : "#62a152",
        x * 47,
        -0.5,
        36 + z * 5,
      );
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      s.box(i % 3 ? "#d6c547" : "#bbcc45", 5, 0.08, 1.1, sign * (half - 5), -0.022, -half + 3 + 1.27 * i);
    }
  }
}

export function mangoOrchard(arena: Arena) {
  const s = solidShapes(), decor = solidShapes();
  ground(s, decor, arena);
  courtyard(decor);
  const garden = arena.garden!;
  const grove = mangoGrove(s, garden);
  farmhouse(s, FARMHOUSE[0], FARMHOUSE[1]);
  const palms = coconutPalms(s, garden);
  const flag = porchFlag();
  const coop = chickenCoop();
  gateways(s);
  country(decor, garden.settings.width / 2);
  const shrubs = solidShapes();
  gardenShrubs(shrubs, garden);
  const hedge = shrubs.mesh();
  hedge.material.flatShading = false;
  const water = canal();
  const solid = s.mesh(),
    background = decor.mesh();
  solid.material.flatShading = background.material.flatShading = false;
  background.castShadow = false;
  const group = new T.Group().add(solid, grove.crowns, palms.tops, flag.mesh, background, hedge);
  freeze(group);
  const dogs = Array.from({ length: garden.settings.dogs }, orchardDog),
    fruit = fruitClusters(garden);
  const flip = solidShapes();
  flip.add(new T.CapsuleGeometry(0.145, 0.34, 3, 9).scale(1, 1, 0.28), "#1e62be");
  flip.add(new T.TorusGeometry(0.128, 0.038, 5, 9, Math.PI).rotateX(1.2), "#f74337", 0, 0.055, 0.048);
  const shoe = flip.mesh();
  const beam = new T.Mesh(
    new T.ConeGeometry(Math.tan(BEAM_ANGLE) * BEAM_LENGTH, BEAM_LENGTH, 24, 1, true)
      .translate(0, -BEAM_LENGTH / 2, 0)
      .rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: "#ffed82",
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  const guards = Array.from({ length: garden.settings.keepers }, (_, i) => ({
    beam: i ? beam.clone() : beam,
    shoe: i ? shoe.clone() : shoe,
  }));
  for (const k of guards) {
    k.beam.visible = k.shoe.visible = false;
    group.add(k.beam, k.shoe);
  }
  const traps = Array.from(
    { length: 3 * guards.length },
    () =>
      new T.Mesh(
        new T.TorusGeometry(0.71, 0.063, 6, 18).rotateX(Math.PI / 2),
        new T.MeshLambertMaterial({ color: "#ee5731" }),
      ),
  );
  group.add(water.group, coop.group, ...dogs.map((d) => d.root), fruit.group, ...traps);
  group.add(new T.HemisphereLight("#fffae7", "#fae3ad", 0.84));
  shoe.visible = false;
  traps.forEach((t) => (t.visible = false));
  let time = 0;
  return {
    group,
    solid,
    bush: grove.blockers,
    release() {
      grove.crowns.dispose();
      palms.tops.dispose();
    },
    moving: new T.Group(),
    advance(seconds: number, dt?: number) {
      time = dt === undefined ? seconds : time + dt;
      water.update(time);
      palms.update(time);
      flag.update(time);
    },
    coopCamera: coop.camera,
    syncOrchard(g: NonNullable<SoloView["orchard"]>, seconds: number, fighters: SoloView["fighters"]) {
      coop.open(g.door);
      const sway = grove.update(g.rustles, seconds, time);
      fruit.sync(g, fighters, time, seconds, sway);
      dogs.forEach((d, i) => d.move(g.dogs[i], time));
      guards.forEach(({ beam, shoe }, i) => {
        const k = g.guards[i];
        beam.visible = !!k?.beam;
        if (k?.beam) {
          beam.position.set(k.beam.x, 1.35, k.beam.z);
          beam.rotation.y = k.beam.yaw;
        }
        shoe.visible = !!k?.sandal;
        if (k?.sandal) {
          shoe.position.set(k.sandal.x, 1.38, k.sandal.z);
          shoe.rotation.set(seconds * 23, k.sandal.yaw, seconds * 5);
        }
      });
      traps.forEach((trap, i) => {
        const t = g.traps[i];
        trap.visible = !!t;
        if (t) trap.position.set(t.x, 0.075, t.z);
      });
    },
  };
}
