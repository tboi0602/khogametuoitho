import { DoubleSide } from "three";
import { surfaceGrid } from "./parametric-surface";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";

export function assemblyProps(m: CampusMesh, p: Fitting) {
  if (p.kind !== "stools" && p.kind !== "lectern" && p.kind !== "drum") return;
  m.at(p, p.y);
  m.contact(0, 0, 0, p.w * 1.6, p.d * 1.7);
  const wood = m.weathered("timber");
  if (p.kind === "stools") {
    // Nest the stools with a clear space between their short legs.
    for (let i = 0; i < (p.h > 1 ? 10 : 8); i++) {
      const base = 0.08 * i;
      m.box("#b3322a", 0, base + 0.294, 0, 0.383, 0.063, 0.362);
      for (const side of [-1, 1]) {
        m.box("#ca4136", 0, base + 0.26, side * 0.156, 0.35, 0.055, 0.044);
        for (const t of [-1, 1])
          m.box("#ad2822", side * 0.153, base + 0.141, t * 0.151, 0.065, 0.281, 0.059, t * 0.073, -side * 0.075);
      }
    }
  } else if (p.kind === "lectern") {
    m.box(wood, 0, 0.078, 0, 0.97, 0.156, 0.683);
    m.box("#a26532", 0, 0.61, 0, 0.81, 1.037, 0.526);
    m.box(wood, 0, 0.614, 0.274, 0.627, 0.835, 0.057);
    for (const side of [-1, 1]) m.box("#b5773c", side * 0.381, 0.612, 0.26, 0.073, 1.015, 0.078);
    m.box(wood, 0, 1.153, 0, 1, 0.139, 0.687, -0.105);
    m.box("#e6d9bd", 0, 1.236, 0, 0.387, 0.014, 0.29, -0.105);
    const trim = "#eabc52";
    m.rod(trim, [-0.34, 1.176, 0.132], [-0.34, 1.795, 0.132], 0.011);
    m.ball(trim, -0.34, 1.8, 0.132, 0.024, 0.024, 0.024);
    m.rod(trim, [-0.548, 1.689, 0.155], [-0.132, 1.689, 0.155], 0.011);
    for (const s of [-1, 1]) m.rod(trim, [-0.34, 1.8, 0.132], [-0.34 + s * 0.203, 1.689, 0.155], 0.0045);
    const pennant = m.surface(
      "pennant",
      384,
      448,
      (c) => {
        c.fillStyle = "#eeb83e";
        c.fillRect(0, 0, 384, 448);
        c.fillStyle = "#ce201c";
        c.fillRect(13, 13, 358, 400);
        c.textAlign = "center";
        c.fillStyle = "#ffe899";
        c.font = "bold 51px serif";
        c.fillText("CỜ LUÂN LƯU", 192, 96, 335);
        c.font = "bold 133px serif";
        c.fillText("★", 192, 254);
        c.font = "bold 37px serif";
        c.fillText("THI ĐUA", 192, 347);
      },
      false,
    );
    pennant.side = DoubleSide;
    m.geometry(
      surfaceGrid(8, 5, (u, v) => [
        -0.34 + (u - 0.5) * (0.143 + 0.235 * v),
        1.263 + 0.424 * v,
        0.165 + 0.012 * Math.sin(u * 11),
      ]),
      pennant,
    );
    m.rod("#404748", [0.31, 1.22, 0.2], [0.245, 1.564, -0.023], 0.016);
    m.rod("#222529", [0.245, 1.564, -0.023], [0.195, 1.59, -0.123], 0.034);
  } else {
    for (const x of [-0.331, 0.331]) for (const z of [-0.28, 0.28]) m.box(wood, x, 0.327, z, 0.074, 0.654, 0.079);
    for (const z of [-0.28, 0.28]) m.box("#86512b", 0, 0.534, z, 0.887, 0.091, 0.091);
    for (let j = -5; j <= 5; j++) {
      const z = j * 0.071;
      m.rod("#9f3025", [0, 0.965, z - 0.037], [0, 0.965, z + 0.037], 0.474 - 0.003 * j * j);
    }
    for (const side of [-1, 1]) {
      const z = side * 0.392;
      for (const offset of [0.065, 0.183]) {
        const radius = offset < 0.1 ? 0.422 : 0.461;
        m.ring("#6e3624", 0, 0.965, z - side * offset, radius, [0, 0, 1]);
        m.ring("#bf8245", 0, 0.965, z - side * (offset - 0.024), radius, [0, 0, 1]);
      }
      m.rod("#77412a", [0, 0.965, z - 0.043], [0, 0.965, z + 0.043], 0.438);
      m.rod("#dfb674", [0, 0.965, z], [0, 0.965, z + side * 0.051], 0.39);
      m.ring("#e7c18b", 0, 0.965, z + side * 0.048, 0.343, [0, 0, 1]);
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI) / 9;
        m.ball(
          "#dfb45b",
          0.409 * Math.cos(a),
          0.965 + 0.408 * Math.sin(a),
          z + side * 0.045,
          0.014,
          0.014,
          0.014,
          true,
        );
      }
    }
  }
}
