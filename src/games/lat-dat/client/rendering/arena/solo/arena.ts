import * as T from "three";
import type { Arena } from "../../../../logic/solo/maps/arena";
import { solidShapes } from "../../solid-shapes";
import { SCENERY as c } from "../palette";
import { freeze } from "../../static-layer";
import { cliff, ledge, routeMarks } from "./highlands";
import { masonry } from "./ruins";
import { ruinsScenery } from "./ruins-scenery";
import { worksite } from "./construction";
import { constructionScenery } from "./construction-scenery";
import { island, ropeBridge } from "./archipelago";
import { archipelagoScenery } from "./archipelago-scenery";
import { coalExpress } from "./coal-express";
import { mangoOrchard } from "./orchard/garden";
import { museumArena } from "./museum";
import { bombTagArenaLayer } from "./bomb-tag";

export type ArenaLayer = {
  group: T.Group;
  solid: T.Object3D;
  bush: T.Object3D;
  moving: T.Group;
  advance?: (seconds: number, dt?: number) => void;
  release?: () => void;
  coopCamera?: ReturnType<typeof mangoOrchard>["coopCamera"];
  syncOrchard?: ReturnType<typeof mangoOrchard>["syncOrchard"];
  syncMuseum?: ReturnType<typeof museumArena>["syncMuseum"];
  syncBombTag?: (
    view: import("../../../../logic/solo/bomb/simulation").BombTagView,
    fighters: import("../../../../logic/solo/snapshot").SoloView["fighters"],
    seconds: number,
  ) => void;
};

export function arenaLayers(arena: Arena): ArenaLayer {
  if (arena.id === "coal-express") return coalExpress(arena);
  if (arena.id === "mango-orchard") return mangoOrchard(arena);
  if (arena.id === "museum-heist") return museumArena(arena.museum);
  if (arena.id === "bomb-tag") return bombTagArenaLayer(arena);
  const stone = solidShapes(),
    leaves = solidShapes();
  const moving = new T.Group();
  routeMarks(stone, arena);
  for (const p of arena.pieces) {
    if (p.kind === "crag") cliff(stone, p, arena.id);
    else if (p.kind === "ledge") ledge(stone, p, arena.id);
    else if (p.kind === "bridge") moving.add(ropeBridge(p.size));
    else if (arena.id === "sky-archipelago") island(stone, p);
    else if (arena.id === "floating-construction") worksite(stone, p);
    else masonry(stone, p);
    if ((p.kind === "plaza" || p.kind === "grass") && p.at[1] < 0) {
      const [x, y, z] = p.at,
        [w, h, d] = p.size;
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7;
        stone.add(
          new T.IcosahedronGeometry(1).scale(w * 0.18, 2 + (i % 4), d * 0.18),
          i % 2 ? c.cliff : c.cliffDeep,
          x + Math.sin(a) * w * 0.34,
          y - h / 2 - (2 + (i % 4)) + 0.32,
          z + Math.cos(a) * d * 0.34,
        );
      }
    }
  }
  if (arena.id === "sky-ruins") ruinsScenery(stone, leaves, arena);
  else if (arena.id === "floating-construction") constructionScenery(stone, leaves, arena);
  else archipelagoScenery(stone, leaves, arena);

  for (const [x, y, z] of arena.bushes) {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        r = i ? 0.75 : 0;
      leaves.add(
        new T.DodecahedronGeometry(i ? 0.9 : 1.2).scale(1, 1.16, 1),
        c.leaves[i % 3],
        x + Math.cos(a) * r,
        y + (i ? 0.45 + (i % 4) * 0.24 : 1.12),
        z + Math.sin(a) * r,
      );
      leaves.add(
        new T.IcosahedronGeometry(0.12),
        c.bloom[i % c.bloom.length],
        x + Math.cos(a) * 1.1,
        y + 1.65 + (i % 4) * 0.17,
        z + Math.sin(a) * 1.1,
      );
    }
  }
  const solid = stone.mesh(),
    bush = leaves.empty() ? new T.Group() : leaves.mesh();
  const group = new T.Group().add(solid, bush);
  freeze(group);
  return { group, solid, bush, moving };
}
