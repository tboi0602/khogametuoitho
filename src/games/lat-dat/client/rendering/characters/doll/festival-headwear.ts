import * as T from "three";
import type { FestivalHat } from "../../../../logic/festival-pieces";
import { clayMaterial } from "./material";
import { HEAD_R } from "./proportions";
import { marks, riders, type Rider } from "./rider-marks";

const white = "#fff9e6",
  gold = "#ffca43",
  rose = "#d72040",
  ink = "#202c45";
type Paint = T.ColorRepresentation;

function hatParts(group: T.Group) {
  function part(shape: T.BufferGeometry, color: Paint, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(shape, clayMaterial({ color, roughness: 0.61 }));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function oval(color: Paint, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    const mesh = part(new T.SphereGeometry(1, 14, 9).scale(w, h, d), color, x, y, z);
    mesh.rotation.z = angle;
    return mesh;
  }
  function disc(color: Paint, y: number, r: number, height: number, top = r) {
    return part(new T.CylinderGeometry(top, r, height, 36), color, 0, y);
  }
  function ring(color: Paint, y: number, r: number, tube: number) {
    return part(new T.TorusGeometry(r, tube, 7, 36).rotateX(Math.PI / 2), color, 0, y);
  }
  function flower(x: number, y: number, z: number, r: number, color: Paint) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      oval(color, x - r * 0.64 * Math.sin(a), y + r * 0.64 * Math.cos(a), z, r * 0.39, r * 0.6, 0.08, a);
    }
    oval(gold, x, y, z + 0.062, r * 0.38, r * 0.38, 0.077);
  }
  return { part, oval, disc, ring, flower };
}
type Parts = ReturnType<typeof hatParts>;

function helmet({ part, oval, disc, ring }: Parts, id: Rider | "fire" | "pith") {
  const fire = id === "fire",
    pith = id === "pith";
  const color = fire ? "#f03025" : pith ? "#536e3c" : riders[id].shell;
  const edge = fire ? gold : pith ? "#3a4b25" : riders[id].trim;
  const r = 1.171,
    h = 1.046;
  part(new T.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, h, r), color, 0, 0.33);
  disc(color, 0.33, r, 0.05);
  ring(edge, 0.319, 1.157, 0.05);
  if (fire || pith) {
    disc(color, 0.27, 1.366, 0.13, 1.146);
    ring(edge, 0.216, 1.35, 0.038);
    disc(edge, 0.454, 1.177, 0.135, 1.163);
    if (fire) oval(rose, 0, 1.281, 0, 0.1, 0.218, 0.826);
    else oval(edge, 0, 1.365, 0, 0.146, 0.07, 0.146);
    oval(gold, 0, 0.706, 1.111, 0.28, 0.31, 0.066);
    oval(fire ? ink : rose, 0, 0.706, 1.148, 0.235, 0.259, 0.06);
    const star = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        rad = i % 2 ? 0.083 : 0.194;
      const x = rad * Math.sin(a),
        y = rad * Math.cos(a);
      if (i) star.lineTo(x, y);
      else star.moveTo(x, y);
    }
    part(new T.ShapeGeometry(star), gold, 0, 0.705, 1.214);
    return;
  }
  const brand = riders[id];
  oval(edge, 0, 0.31, 0.996, 0.89, 0.062, 0.426);
  oval(color, 0, 0.351, 1.004, 0.865, 0.057, 0.418);
  for (const s of [-1, 1]) {
    oval(edge, s * 1.09, 0.125, 0.007, 0.11, 0.33, 0.283);
    oval(color, s * 1.148, 0.151, 0.013, 0.082, 0.254, 0.236);
    oval(brand.ink, s * 1.226, 0.148, 0.024, 0.018, 0.081, 0.083);
    // Two thin arcs over the sides of the dome, clear of the visor and lettering.
    const stripe = new T.SphereGeometry(1, 4, 24, (s > 0 ? Math.PI : 0) - 0.055, 0.11, 0, Math.PI / 2);
    part(stripe.scale(r + 0.009, h + 0.009, r + 0.009), brand.ink, 0, 0.33);
  }
  const size = id === "be" ? 0.705 : id === "sm" ? 1.265 : 1.07;
  for (const s of [-1, 1]) {
    const { vertices, indices } = marks[id];
    const xyz = vertices.flatMap(([u, v]) => {
      const y = 0.442 + v * size;
      const radius = r * Math.sqrt(1 - (y / h) ** 2) + 0.024;
      const a = u * size;
      return [s * radius * Math.sin(a), 0.33 + y, s * radius * Math.cos(a)];
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    part(g, brand.ink);
  }
}

function tiara({ part, oval, ring, flower }: Parts, id: "glass" | "apple" | "moon") {
  const ice = id === "glass",
    apple = id === "apple";
  const metal = apple ? "#e7eefe" : gold;
  const gem = ice ? "#5bedff" : apple ? rose : "#a581f0";
  ring(metal, 0.798, 0.907, 0.053);
  for (const s of [-1, 1]) {
    for (let i = 1; i <= 3; i++) {
      const a = 0.26 * i;
      const y = 0.908 + (4 - i) * 0.031;
      const x = s * 0.854 * Math.sin(a),
        z = 0.864 * Math.cos(a);
      oval(metal, x, y, z, 0.103, 0.261 - i * 0.026, 0.071, -s * 0.45);
      oval(gem, x, y - 0.044, z + 0.057, 0.06, 0.084, 0.042);
    }
    if (apple) flower(0.769 * s, 0.564, 0.677, 0.157, white);
  }
  if (apple) {
    for (const s of [-1, 1]) oval(rose, s * 0.072, 1.093, 0.897, 0.156, 0.189, 0.13, -s * 0.32);
    oval("#43a470", 0.099, 1.304, 0.89, 0.061, 0.152, 0.064, -1.08);
    oval(white, -0.127, 1.14, 1.021, 0.029, 0.061, 0.012, -0.42);
  } else if (ice) {
    part(new T.OctahedronGeometry(1).scale(0.197, 0.346, 0.145), metal, 0, 1.12, 0.892);
    part(new T.OctahedronGeometry(1).scale(0.128, 0.259, 0.091), gem, 0, 1.12, 0.98);
  } else {
    part(new T.TorusGeometry(0.23, 0.077, 8, 22, Math.PI * 1.46).rotateZ(0.202), gold, 0, 1.148, 0.903);
    oval(white, 0.062, 1.178, 0.924, 0.096, 0.096, 0.083);
  }
}

export function festivalHeadwear(id: FestivalHat, shirt: T.Color) {
  const group = new T.Group();
  group.scale.setScalar(HEAD_R);
  const parts = hatParts(group);
  const { oval, part, disc, ring, flower } = parts;
  switch (id) {
    case "grab":
    case "be":
    case "sm":
    case "fire":
    case "pith":
      helmet(parts, id);
      group.rotation.x = -0.105;
      break;
    case "turban":
      disc(shirt, 0.936, 1.031, 0.643, 0.956);
      for (let j = 0; j < 4; j++)
        ring(j === 1 ? gold : shirt, 0.684 + j * 0.149, 1.039 - j * 0.026, j === 1 ? 0.065 : 0.103);
      flower(0, 0.936, 1.087, 0.209, gold);
      break;
    case "flat":
      disc("#e6b369", 0.855, 1.716, 0.161, 1.677);
      disc("#ecce8b", 1.073, 0.866, 0.459, 0.719);
      ring("#8c4c35", 0.811, 1.715, 0.035);
      ring(gold, 0.948, 1.505, 0.023);
      for (const s of [-1, 1]) {
        oval(rose, s * 1.267, 0.254, 0, 0.06, 0.619, 0.063, s * 0.137);
        oval(rose, s * 1.189, -0.356, 0, 0.084, 0.189, 0.075);
        oval(gold, s * 1.191, -0.236, 0, 0.082, 0.081, 0.085);
      }
      group.rotation.x = -0.117;
      break;
    case "peach":
    case "apricot":
      for (const s of [-1, 1])
        oval("#32976b", -0.778 + s * 0.185, 0.641 + s * 0.185, 0.732, 0.091, 0.21, 0.071, -1.031);
      flower(-0.75, 0.681, 0.793, 0.241, id === "peach" ? "#ff789e" : "#ffec59");
      flower(-0.478, 0.87, 0.744, 0.147, white);
      break;
    case "apple":
    case "glass":
    case "moon":
      tiara(parts, id);
      break;
    case "hood": {
      const shell = new T.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.703);
      const pos = shell.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i),
          y = pos.getY(i);
        const lift = T.MathUtils.smoothstep(z, 0, 0.8) * (1 - y) * 0.696;
        pos.setXYZ(i, pos.getX(i) * 1.279, y * 1.337 + lift, z * 1.316 - 0.054);
      }
      shell.computeVertexNormals();
      part(shell, rose);
      for (const s of [-1, 1]) oval(rose, s * 1.067, -0.379, 0.181, 0.184, 0.457, 0.336, -s * 0.226);
      break;
    }
    case "frog":
      oval("#6fca50", 0, 0.653, 0, 1.196, 0.719, 1.166);
      for (const s of [-1, 1]) {
        oval("#80da56", 0.617 * s, 1.113, 0.481, 0.33, 0.359, 0.32);
        oval(white, 0.617 * s, 1.11, 0.689, 0.249, 0.259, 0.166);
        oval(ink, 0.601 * s, 1.096, 0.801, 0.141, 0.159, 0.092);
        oval(white, 0.598 * s - 0.046, 1.147, 0.881, 0.043, 0.052, 0.025);
        oval("#ff967a", 0.549 * s, 0.712, 1.035, 0.153, 0.08, 0.047);
      }
      disc(gold, 1.446, 0.249, 0.3, 0.324);
      for (const s of [-1, 0, 1]) oval(gold, s * 0.238, 1.605, 0, 0.087, 0.144, 0.086);
      oval(rose, 0, 1.495, 0.306, 0.071, 0.088, 0.028);
      break;
    case "witch": {
      disc(ink, 0.611, 1.435, 0.109, 1.456);
      const cone = part(new T.CylinderGeometry(0.04, 1.103, 1.07, 32, 7), shirt, 0, 1.18);
      const p = cone.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.624 * (p.getY(i) + 0.535) ** 3);
      cone.geometry.computeVertexNormals();
      disc(ink, 0.75, 1.119, 0.196, 0.95);
      oval(gold, 0, 0.75, 1.035, 0.17, 0.171, 0.084);
      oval(gold, 0.612, 1.704, 0, 0.122, 0.12, 0.128);
      group.rotation.z = -0.076;
      break;
    }
    case "forest":
      disc("#873c29", 0.471, 1.156, 0.201, 1.104);
      for (const s of [-1, 1]) oval("#48aa5c", s * 0.206, 0.688, 1.021, 0.138, 0.317, 0.123, -0.856 * s);
      oval(gold, 0, 0.496, 1.15, 0.143, 0.142, 0.062);
      break;
  }
  return group;
}
