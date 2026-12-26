// One palette for the whole island, so the scene reads as a single picture: soft daylight on
// pale stone ruins, sage grass and warm timber, fading into a blue-grey haze.
// Scenery is muted; anything a player can push, pull, press or ride uses the stronger
// `INTERACTIVE` colours so it stands out at a glance.
// `scripts/lat-dat/build-models.mjs` hands these same values to Blender, so the baked models
// and the pieces drawn in code always match. Keep them plain "#rrggbb" strings.

export const SCENERY = {
  snow: "#e3f5ff", iceEdge: "#90c5e1",
  lawn: "#9dbb72",
  lawnEdge: "#86a660",
  soil: "#8f7a5f",
  sand: "#e6d6b4",
  stone: "#dcd8cf",
  stoneDark: "#bfb9ad",
  stoneTrim: "#ebe8e1",
  slit: "#4f4b47",
  cliff: "#a08a76",
  cliffDeep: "#7d6b5e",
  wood: "#c99d62",
  woodDark: "#8e6a43",
  iron: "#5d6066",
  rope: "#d9c7a0",
  bark: "#7a5e45",
  sack: "#cdb58c",
  leaves: ["#7f9f5a", "#6d8f4c", "#93ad66"],
  pine: "#5f7f4f",
  bloom: ["#f4f1e8", "#efd98a"],
  signBoard: "#e9dcc0",
  signInk: "#3f352b",
  sky: "#82c5ee",
  horizon: "#e9f3fa",
  haze: "#d9e9f5",
} as const;

export const INTERACTIVE = {
  beam: "#ce8542", beamEdge: "#643d30", ice: "#9bddea", iceEdge: "#285677", brass: "#ffc547",
  crate: "#c8743a",
  crateTrim: "#8f5128",
  weight: "#3f5fa8",
  weightBand: "#e8e4da",
  swingPole: "#6b5a48",
  swingGrip: "#e0b13a",
  metal: "#9ea3a8",
  door: "#b8423a",
  doorTrim: "#4e4f55",
  pad: "#c8443c",
  padRim: "#8b8578",
  padGlow: "#ffd9a0",
} as const;
