import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { finishMaterial, patternUnit } from "./surfaces/materials";
import type { Finish, Shape } from "../../../logic/maps/geometry";

/**
 * World-aligned UVs: each face takes the texture on the plane it mostly faces,
 * so bricks, boards and tiles keep one real-world size on every prop.
 */
function project(g: T.BufferGeometry, unit: number) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    const [u, v] =
      ay >= ax && ay >= az
        ? [p.getX(i), p.getZ(i)]
        : ax >= az
          ? [p.getZ(i), p.getY(i)]
          : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / unit;
    uv[i * 2 + 1] = v / unit;
  }
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
}

// Batch static props and collision surfaces by material.
export function scenery(room: T.Group, zoned = false) {
  const zones = new Map<
    number,
    Map<Exclude<Finish, "boundary">, T.BufferGeometry[]>
  >();
  function add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    finish: Finish = "grain",
  ) {
    if (finish === "boundary") return g.dispose();
    if (g.index) g = g.toNonIndexed();
    const c = new T.Color(color);
    const rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) rgb.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.translate(x, y, z);
    // A crate face shows one whole crate side, so it keeps the box's own UVs.
    if (finish !== "crate" || !g.attributes.uv) project(g, patternUnit(finish));
    const zone = zoned
      ? Math.floor((z + 18) / 16) * 3 + (x < -8 ? 0 : x > 8 ? 2 : 1)
      : 0;
    let batches = zones.get(zone);
    if (!batches) {
      batches = new Map();
      zones.set(zone, batches);
    }
    const list = batches.get(finish) ?? [];
    list.push(g);
    batches.set(finish, list);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    finish: Finish = "grain",
    shape?: Shape,
  ) {
    if (finish === "boundary") return;
    if (shape === "barrel") return barrel(x, y, z, w, h, d, color, finish);
    if (shape === "pipe") return pipe(x, y, z, w, h, d, color, finish);
    if (shape === "column") {
      const r = Math.min(w, d) / 2;
      return add(new T.CylinderGeometry(r, r, h, 24), x, y, z, color, finish);
    }
    // Sandbags and cushions: a box so rounded it reads as a stuffed sack.
    if (shape === "sack")
      return add(
        new RoundedBoxGeometry(
          w,
          h,
          d,
          zoned ? 1 : 3,
          Math.min(w, h, d) * 0.45,
        ),
        x,
        y,
        z,
        color,
        finish,
      );
    const small = Math.min(w, h, d),
      large = Math.max(w, h, d);
    // Props get softly rounded edges that catch the light; walls and floors
    // stay square so neighbouring pieces meet without grooves.
    // One bevel segment: at 2 cm the extra rows were invisible but tripled
    // the triangle count of every prop.
    const g =
      finish !== "crate" && large < 3.2 && small >= (zoned ? 0.16 : 0.05)
        ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.022, small * 0.25))
        : new T.BoxGeometry(w, h, d);
    add(g, x, y, z, color, finish);
  }
  /** Upright drum: a cylinder with two raised hoops and a lipped lid. */
  function barrel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    finish: Finish,
  ) {
    const r = Math.min(w, d) / 2;
    add(
      new T.CylinderGeometry(r * 0.97, r * 0.97, h, 24),
      x,
      y,
      z,
      color,
      finish,
    );
    for (const t of [-0.28, 0.28])
      add(
        new T.TorusGeometry(r * 0.985, 0.012, 5, 24).rotateX(Math.PI / 2),
        x,
        y + t * h,
        z,
        color,
        finish,
      );
    add(
      new T.TorusGeometry(r * 0.94, 0.016, 5, 24).rotateX(Math.PI / 2),
      x,
      y + h / 2 - 0.016,
      z,
      color,
      finish,
    );
  }
  /** Pipe run along the box's longest horizontal side, with flanged joints. */
  function pipe(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    finish: Finish,
  ) {
    const along = w >= d ? "x" : "z",
      length = Math.max(w, d),
      r = Math.min(Math.min(w, d), h) / 2;
    const turn = (g: T.BufferGeometry) =>
      along === "x" ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2);
    add(turn(new T.CylinderGeometry(r, r, length, 20)), x, y, z, color, finish);
    const joints = Math.max(1, Math.round(length / 3));
    for (let i = 0; i <= joints; i++) {
      const t =
        -length / 2 +
        Math.min(length - 0.04, Math.max(0.04, (i / joints) * length));
      add(
        turn(new T.CylinderGeometry(r * 1.12, r * 1.12, 0.07, 20)),
        x + (along === "x" ? t : 0),
        y,
        z + (along === "z" ? t : 0),
        color,
        finish,
      );
    }
  }
  function beam(
    a: number[],
    b: number[],
    r: number,
    color: number,
    finish: Finish = "grain",
  ) {
    const end = new T.Vector3(...b),
      start = new T.Vector3(...a);
    const middle = start.clone().lerp(end, 0.5);
    const g = new T.CylinderGeometry(r, r, end.distanceTo(start), 12);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        end.sub(start).normalize(),
      ),
    );
    add(g, middle.x, middle.y, middle.z, color, finish);
  }
  /** Flat cloth such as a bunting flag: one triangle, seen from both sides. */
  function flag(
    a: number[],
    b: number[],
    c: number[],
    color: number,
    finish: Finish = "grain",
  ) {
    const g = new T.BufferGeometry().setFromPoints(
      [a, b, c, a, c, b].map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    g.computeVertexNormals();
    add(g, 0, 0, 0, color, finish);
  }
  /** Glowing bulbs, all drawn in one instanced call per colour. */
  const bulbs = new Map<
    string,
    { radius: number; color: number; glow: number; at: number[][] }
  >();
  function glow(
    at: number[],
    radius: number,
    color = 0xfff1c8,
    emissive = 0xffd98a,
  ) {
    const key = `${radius}:${color}:${emissive}`;
    const set = bulbs.get(key) ?? { radius, color, glow: emissive, at: [] };
    set.at.push(at);
    bulbs.set(key, set);
  }
  // Floors, ceilings, rugs, wall art and decorative bunting never need to cast
  // directional shadows onto themselves — skipping them cuts shadow-pass tris by ~65%.
  const nonShadowFinishes = new Set<Exclude<Finish, "boundary">>([
    "marble_dot",
    "checker",
    "checker_navy",
    "parquet",
    "hex_blue",
    "grass_turf",
    "backrooms_carpet",
    "rug",
    "carpet",
    "ceiling_coffer",
    "art",
  ]);
  function flush() {
    const materials = new Map<
      Exclude<Finish, "boundary">,
      T.MeshStandardMaterial
    >();
    for (const batches of zones.values())
      for (const [finish, parts] of batches) {
        let material = materials.get(finish);
        if (!material) {
          material = finishMaterial(finish);
          materials.set(finish, material);
        }
        const mesh = new T.Mesh(mergeGeometries(parts), material);
        mesh.geometry.computeBoundingSphere();
        mesh.castShadow = !nonShadowFinishes.has(finish);
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        room.add(mesh);
        parts.forEach((part) => part.dispose());
      }
    for (const { radius, color, glow, at } of bulbs.values()) {
      const mesh = new T.InstancedMesh(
        new T.SphereGeometry(radius, 10, 8),
        new T.MeshStandardMaterial({
          color,
          emissive: glow,
          emissiveIntensity: 1.6,
        }),
        at.length,
      );
      at.forEach(([x, y, z], i) =>
        mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)),
      );
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      room.add(mesh);
    }
  }
  return { box, add, beam, flag, glow, flush };
}
export type Scenery = ReturnType<typeof scenery>;
