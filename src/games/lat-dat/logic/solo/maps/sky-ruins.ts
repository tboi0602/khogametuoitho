import { piece, type Layout } from "./arena";

// Sunlit central golden-ring courtyard framed by raised ruined temple terraces,
// stone arch bridges, and stepping-stone paths leading to floating side islets.
const pieces = [piece("plaza", [0, -1, 0], [13, 2, 16])];

for (const side of [-1, 1]) {
  pieces.push(
    // North & south spawn aprons flush with the main courtyard (outer ascent lips at z = ±13).
    piece("plaza", [0, -1, 10.5 * side], [9, 2, 5]),
    // Temple cliff foundation extending behind the raised sanctuary terrace.
    piece("plaza", [5.2 * side, -1, 8.6 * side], [4.2, 2, 4.8]),

    // Stone arch bridge connecting the courtyard to the floating side ruin islet.
    piece("plaza", [7.85 * side, -1, -3.8 * side], [2.9, 2, 2.4]),
    // Stepping-stone blocks crossing the sky gap on the opposite side of the islet.
    piece("stone", [7.35 * side, -0.5, 1.6 * side], [1.0, 1.0, 1.25]),
    piece("stone", [8.45 * side, -0.5, 1.6 * side], [1.0, 1.0, 1.25]),
    // Outer floating side island (east/west ascent lips at x = ±13.9, z = ∓1).
    piece("plaza", [11.5 * side, -1, -1.0 * side], [4.8, 2, 10.0]),

    // Raised ruined temple sanctuary at top of courtyard stairs (y = 3.0) + two pull-up pyramid tiers.
    piece("stone", [5.2 * side, 1.5, 5.7 * side], [3.2, 3.0, 3.4]),
    piece("stone", [5.2 * side, 2.3, 8.1 * side], [2.8, 4.6, 1.5]),
    piece("stone", [5.2 * side, 3.1, 9.7 * side], [3.1, 6.2, 1.8]),

    // Dramatic rock crags anchoring the temple pyramid and outer island cliff.
    piece("crag", [7.6 * side, 2.6, 9.3 * side], [2.8, 15.0, 4.2]),
    piece("crag", [6.6 * side, 1.6, 11.1 * side], [2.4, 10.8, 2.2]),
    piece("crag", [12.9 * side, 1.9, -5.2 * side], [2.4, 11.4, 2.4]),
    piece("crag", [12.6 * side, 0.9, 3.4 * side], [2.2, 7.6, 2.0]),

    // Low crumbling stone walls & cover blocks around the courtyard & side islet.
    piece("stone", [-5.8 * side, 0.55, 2.4 * side], [0.55, 1.1, 1.8]),
    piece("stone", [10.4 * side, 0.65, -5.2 * side], [2.2, 1.3, 0.6]),
    // Classic fluted ruin pillars + a toppled broken column framing the open courtyard corner.
    piece("pillar", [-5.6 * side, 1.75, 4.4 * side], [1.15, 3.5, 1.15]),
    piece("pillar", [-5.6 * side, 1.25, 6.6 * side], [1.1, 2.5, 1.1]),
    piece("pillar", [-4.6 * side, 0.45, 7.4 * side], [2.4, 0.9, 0.9], 0.36),
  );

  // Wide walkable stone staircase climbing from the courtyard up to the temple sanctuary (y = 0 -> 3.0).
  for (let i = 0; i < 12; i++) {
    const height = (i + 1) * 0.25;
    pieces.push(piece("step", [5.2 * side, height / 2, (i * 0.45 - 1.175) * side], [2.6, height, 0.45]));
  }
}

export const ruins: Layout = {
  id: "sky-ruins",
  revision: 4,
  overlooks: [
    [5.2, 6.2, 9.7],
    [-5.2, 6.2, -9.7],
  ],
  ascents: [
    { entry: [0, 0, -13], heading: 2, bend: 1, name: "Vách Đền" },
    { entry: [0, 0, 13], heading: 0, bend: 1, name: "Vách Tháp" },
    { entry: [13.9, 0, -1], heading: 1, bend: 0, name: "Đỉnh Đông" },
    { entry: [-13.9, 0, 1], heading: -1, bend: 0, name: "Đỉnh Tây" },
  ],
  killY: -5,
  starts: [
    [0, 0, -11],
    [0, 0, 11],
    [-11.5, 0, 1.5],
    [11.5, 0, -1.5],
    [-11.5, 0, 4.0],
    [11.5, 0, -4.0],
    [-2.8, 0, -10.5],
    [2.8, 0, 10.5],
    [2.8, 0, -6.2],
    [-2.8, 0, 6.2],
  ],
  bushes: [
    [-5.6, 0, 6.6],
    [5.6, 0, -6.6],
    [3.6, 0, 7.6],
    [-3.6, 0, -7.6],
    [9.8, 0, 3.2],
    [-9.8, 0, -3.2],
    [12.8, 0, 1.6],
    [-12.8, 0, -1.6],
  ],
  pieces,
};
