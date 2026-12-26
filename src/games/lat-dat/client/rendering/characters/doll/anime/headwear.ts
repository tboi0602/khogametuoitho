import * as T from "three";
import type { AnimeGear } from "../../../../../logic/look";
import { clayMaterial } from "../material";
import { HEAD_R, RIBBON_PITCH, STRAW_BRIM } from "../proportions";

export function animeHeadwear(gear: AnimeGear) {
  const result = new T.Group();
  result.scale.setScalar(HEAD_R);
  const navy = "#15264b",
    gold = "#ffbc3a";
  const materials = new Map<string, T.Material>();
  function piece(shape: T.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
    if (!materials.has(color))
      materials.set(color, clayMaterial({ color, roughness: color === "#c5d1de" ? 0.42 : 0.81 }));
    const part = new T.Mesh(shape, materials.get(color));
    part.position.set(x, y, z);
    result.add(part);
    return part;
  }
  const profile = (rows: number[][], color: string) =>
    piece(
      new T.LatheGeometry(
        rows.map(([x, y]) => new T.Vector2(x, y)),
        48,
      ),
      color,
    );
  function ring(radius: number, tube: number, y: number, color: string) {
    const m = piece(new T.TorusGeometry(radius, tube, 7, 48), color, 0, y);
    m.rotation.x = Math.PI / 2;
  }
  if (gear === "straw") {
    profile(
      [
        [0, 0.536],
        [1.071, 0.51],
        [1.391, 0.538],
        [1.615, 0.575],
        [STRAW_BRIM.radius, 0.626],
        [1.572, 0.652],
        [1.331, 0.615],
        [1.065, 0.608],
        [1.047, 1.02],
        [0.957, 1.211],
        [0.783, 1.327],
        [0.51, 1.407],
        [0, 1.43],
      ],
      "#f6bd52",
    );
    profile(
      [
        [1.072, 0.639],
        [1.068, 0.693],
        [1.059, 0.887],
        [1.032, 0.902],
      ],
      "#be1b2a",
    );
    ring(1.596, 0.04, STRAW_BRIM.height, "#df9132");
    for (const [r, y] of [
      [1.247, 0.61],
      [1.414, 0.625],
      [1.01, 1.115],
      [0.881, 1.269],
    ])
      ring(r, 0.012, y, "#df9d3e");
    result.rotation.x = STRAW_BRIM.pitch;
  } else if (gear === "gold") {
    // Three drops grouped at the left ear.
    for (let i = 0; i < 3; i++) {
      const x = 1.009 + 0.053 * i,
        z = 0.199 - 0.143 * i;
      piece(new T.TorusGeometry(0.066, 0.016, 6, 12), gold, x, -0.168, z).rotation.y = 0.59;
      piece(new T.CylinderGeometry(0.027, 0.033, 0.293, 8), gold, x, -0.346, z);
      piece(new T.SphereGeometry(0.038, 8, 6), gold, x, -0.493, z);
    }
  } else {
    const ribbon = gear === "ribbon";
    profile(
      [
        [0.84, 0.255],
        [1.142, 0.272],
        [1.149, 0.324],
        [1.074, 0.745],
        [1.021, 0.762],
        [0.745, 0.684],
      ],
      navy,
    );
    if (ribbon) {
      result.rotation.x = RIBBON_PITCH;
      result.scale.multiplyScalar(1.035);
    }
    for (const s of [-1, 1]) {
      piece(new T.SphereGeometry(1, 12, 8).scale(0.195, 0.42, 0.135), navy, s * 0.211, 0.227, ribbon ? -1.063 : -1.165).rotation.z =
        s * 0.54;
    }
    // Curved metal plate, pins and raised spiral share the same head draw.
    const z = (x: number, y: number) => 1.163 - 0.405 * x * x - 0.154 * (y - 0.316);
    const plate = new T.BoxGeometry(1.357, 0.375, 0.055, 20, 4, 1);
    const p = plate.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i) + 0.506;
      p.setXYZ(i, x, y, p.getZ(i) + z(x, y));
    }
    plate.computeVertexNormals();
    piece(plate, "#c5d1de");
    for (const side of [-1, 1])
      for (const y of [0.394, 0.506, 0.619]) {
        piece(new T.SphereGeometry(0.027, 8, 6), "#637488", 0.592 * side, y, z(0.592, y) + 0.031);
      }
    const path = [
      [0.248, 0.635],
      [0.176, 0.599],
      [0.12, 0.548],
      [0.048, 0.627],
      [-0.056, 0.611],
      [-0.13, 0.516],
      [-0.19, 0.411],
      [-0.007, 0.403],
      [0.089, 0.426],
      [0.119, 0.507],
      [0.066, 0.565],
      [-0.002, 0.558],
      [-0.045, 0.509],
      [-0.02, 0.465],
      [0.038, 0.472],
      [0.042, 0.503],
    ];
    const curve = new T.CatmullRomCurve3(
      path.map(([x, y]) => new T.Vector3(x, y, z(x, y) + 0.039)),
      false,
      "centripetal",
    );
    piece(new T.TubeGeometry(curve, 50, 0.019, 6), "#202839");
  }
  return result;
}
