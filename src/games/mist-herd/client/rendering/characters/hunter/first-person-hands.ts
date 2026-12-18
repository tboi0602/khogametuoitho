import * as T from "three";
import { shapes } from "../../shapes";

type Point = [number, number, number];
type Parts = ReturnType<typeof shapes>;
const skin = 0xffba82,
  leather = 0x663623,
  trim = 0xb87538;

// Coordinates in millimetres. Round the ends of each curved finger.
function finger(parts: Parts, path: Point[], radius: number, color = skin) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const tube = new T.TubeGeometry(curve, 10, radius, 8, false).toNonIndexed();
  tube.deleteAttribute("uv");
  const tint = new T.Color(color);
  const colors = new T.BufferAttribute(
    new Float32Array(tube.attributes.position.count * 3),
    3,
  );
  for (let i = 0; i < colors.count; i++)
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  tube.setAttribute("color", colors);
  parts.coloredPart(tube);
  const size = radius * 2;
  for (const p of [path[0], path[path.length - 1]])
    parts.gem(color, ...p, size, size, size);
}

// Model the grip in the bow's frame so the fingers follow the handle.
export function bowHand() {
  const b = shapes(true);
  b.rod(0x566033, [-108, -480, 480], [-86, -311, 253], 145, 102);
  b.rod(0xf1cc96, [-86, -315, 257], [-80, -266, 224], 106, 94);
  b.rod(skin, [-80, -266, 224], [-31, -82, 80], 92, 57);
  b.rod(leather, [-61, -194, 167], [-37, -105, 95], 83, 65);
  b.rod(trim, [-61, -195, 168], [-58, -184, 159], 85, 83);
  b.rod(0x42261e, [-42, -122, 109], [-38, -106, 96], 71, 68);
  b.gem(skin, -34, -13, 49, 114, 192, 103, -0.44);
  b.gem(skin, -52, -3, 4, 76, 163, 107);
  for (const [y, r, x] of [
    [57, 20, 55],
    [16, 20, 56],
    [-24, 19, 52],
    [-61, 16, 46],
  ]) {
    finger(
      b,
      [
        [-54, y, 4],
        [-43, y, -40],
        [6, y, -57],
        [x - 6, y, -35],
        [x, y, 6],
        [x - 6, y + 2, 36],
        [x - 24, y + 4, 51],
      ],
      r,
    );
  }
  finger(
    b,
    [
      [-42, 9, 65],
      [-18, 39, 82],
      [16, 55, 78],
      [46, 60, 51],
    ],
    23,
    0xffc18a,
  );
  const mesh = b.mesh();
  mesh.name = "bow-hand";
  mesh.scale.setScalar(0.001);
  return mesh;
}

export function stringHand() {
  const b = shapes(true);
  b.rod(0x566033, [450, -460, -180], [310, -280, -410], 152, 102);
  b.rod(skin, [310, -280, -410], [195, -208, -490], 105, 61);
  b.rod(leather, [273, -257, -435], [213, -220, -478], 92, 72);
  b.rod(trim, [276, -259, -433], [266, -253, -440], 94, 92);
  b.gem(skin, 179, -209, -508, 134, 142, 116, 0, -0.35);
  for (const [y, r, x] of [
    [-146, 16, 99],
    [-193, 17, 100],
    [-226, 15, 108],
    [-254, 13, 125],
  ]) {
    finger(
      b,
      [
        [176, y - 15, -508],
        [147, y, -535],
        [129, y, -571],
        [x, y, -579],
        [x - 4, y, -551],
      ],
      r,
    );
  }
  finger(
    b,
    [
      [188, -201, -472],
      [152, -185, -469],
      [122, -181, -493],
      [111, -185, -518],
    ],
    19,
  );
  const mesh = b.mesh();
  mesh.scale.setScalar(0.001);
  mesh.name = "string-hand";
  return mesh;
}
