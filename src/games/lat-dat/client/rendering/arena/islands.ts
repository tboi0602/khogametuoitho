import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Block, Level } from "../../../logic/levels/cloud-isle";
import { kitMaterial, merged, placed, plain, transform, type Kit, type KitPiece } from "../assets/kit";
import { seeded } from "../../../logic/levels/seeded";
import { SCENERY } from "./palette";

/**
 * Floating islands: a lawn slab drawn in code (its top must match the collision box exactly),
 * a band of soil under it, and big rock masses from the kit hanging underneath. Everything is
 * merged into one vertex-coloured mesh. Gate walls and wooden frames are in `architecture.ts`.
 */

/** Colours a geometry `top` where it faces up and `side` elsewhere, fading `side` to `bottom` downward. */
function paint(geometry: T.BufferGeometry, top: string, side: string, bottom = side) {
  const pos = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const t = new T.Color(top), s = new T.Color(side), b = new T.Color(bottom), c = new T.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = (pos.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
    if (normal.getY(i) > 0.6) c.copy(t);
    else c.copy(b).lerp(s, k);
    c.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geometry;
}

const CLIFFS: KitPiece[] = ["cliff_0", "cliff_1", "cliff_2", "cliff_3"];
const TURF = 0.34;
const SOIL = 0.55;

function island(kit: Kit, block: Block, seed: number, out: T.BufferGeometry[], snowy: boolean) {
  const [x, y, z] = block.at;
  const [w, h, d] = block.size;
  const rand = seeded(97 + seed * 31);
  const top = y + h / 2;
  const lawn = paint(new RoundedBoxGeometry(w + 0.16, TURF, d + 0.16, 4, 0.14), snowy ? SCENERY.snow : block.paint ?? SCENERY.lawn, snowy ? SCENERY.iceEdge : SCENERY.lawnEdge);
  out.push(plain(lawn).translate(x, top - TURF / 2 + 0.02, z));
  lawn.dispose();
  const soil = paint(new RoundedBoxGeometry(w - 0.04, SOIL, d - 0.04, 2, 0.12), SCENERY.soil, SCENERY.soil, SCENERY.cliff);
  out.push(plain(soil).translate(x, top - TURF - SOIL / 2 + 0.06, z));
  soil.dispose();
  // The main mass fills the footprint and hangs well below the box; smaller ones break the outline.
  const hang = top - TURF - SOIL + 0.12;
  const depth = h + Math.max(3, Math.min(w, d) * 0.75);
  const pick = () => CLIFFS[Math.floor(rand() * CLIFFS.length)];
  out.push(placed(kit, pick(), transform(x, hang, z, rand() < 0.5 ? 0 : Math.PI, w * 1.02, depth, d * 1.02)));
  for (let i = 0; i < 3; i++) {
    const sx = w * (0.35 + rand() * 0.2), sz = d * (0.35 + rand() * 0.2);
    const ox = (rand() - 0.5) * (w - sx), oz = (rand() - 0.5) * (d - sz);
    out.push(placed(kit, pick(), transform(x + ox, hang - depth * (0.25 + rand() * 0.2), z + oz, rand() * Math.PI * 2, sx, depth * (0.45 + rand() * 0.3), sz)));
  }
}

export function buildIslands(level: Level, kit: Kit) {
  const group = new T.Group();
  const chunks = new Map<number,T.BufferGeometry[]>();
  level.blocks.forEach((block,i)=>{
    if(block.tone!=="grass")return;
    const key=level.route?Math.floor(block.at[2]/65):0;
    const parts=chunks.get(key)??[];
    chunks.set(key,parts);
    island(kit,block,i,parts,level.decks.some(d=>d.kind==="ice"));
  });
  const material=kitMaterial();
  const geometry=Array.from(chunks.values(),parts=>merged(parts));
  for(const g of geometry){
    const mesh=new T.Mesh(g,material);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  return {group,dispose(){for(const g of geometry)g.dispose();material.dispose();}};
}
