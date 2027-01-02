import type { HippoSkinId } from "../../../../logic/types";

export type HippoPalette = {
  id: HippoSkinId;
  label: string;
  body: string;
  belly: string;
  snout: string;
  earInner: string;
  outline: string;
  gasColor: string;
};

export const HIPPO_PALETTES: Record<HippoSkinId, HippoPalette> = {
  pink: {
    id: "pink",
    label: "Hà Mã Dâu",
    body: "#f484a5",
    belly: "#ffc7d7",
    snout: "#f9a4bd",
    earInner: "#d95079",
    outline: "#4a1c2d",
    gasColor: "#a6e842",
  },
  mint: {
    id: "mint",
    label: "Hà Mã Bạc Hà",
    body: "#58d1be",
    belly: "#bdf5ea",
    snout: "#80e2d2",
    earInner: "#2c9987",
    outline: "#16463f",
    gasColor: "#b8f24d",
  },
  lavender: {
    id: "lavender",
    label: "Hà Mã Khoai Môn",
    body: "#aa8ff5",
    belly: "#dfd4ff",
    snout: "#c2acfa",
    earInner: "#7654cc",
    outline: "#2c1d59",
    gasColor: "#c8f052",
  },
  lemon: {
    id: "lemon",
    label: "Hà Mã Chanh",
    body: "#f6ca4b",
    belly: "#fff1b8",
    snout: "#fadc7f",
    earInner: "#cc8f14",
    outline: "#4d3408",
    gasColor: "#9ee83b",
  },
  sky: {
    id: "sky",
    label: "Hà Mã Mây Xanh",
    body: "#6ab8f7",
    belly: "#cfe8ff",
    snout: "#94cdfa",
    earInner: "#2c7ac4",
    outline: "#143559",
    gasColor: "#a6e842",
  },
  peach: {
    id: "peach",
    label: "Hà Mã Đào",
    body: "#fb9b6c",
    belly: "#ffd5be",
    snout: "#fdb591",
    earInner: "#d46331",
    outline: "#54220c",
    gasColor: "#b8f24d",
  },
  berry: {
    id: "berry",
    label: "Hà Mã Việt Quất",
    body: "#7f8ce8",
    belly: "#ced5ff",
    snout: "#a0aaf0",
    earInner: "#4c59b5",
    outline: "#1d2459",
    gasColor: "#c8f052",
  },
  matcha: {
    id: "matcha",
    label: "Hà Mã Matcha",
    body: "#8ec96b",
    belly: "#d4f0c0",
    snout: "#abdc8c",
    earInner: "#538c35",
    outline: "#214013",
    gasColor: "#d4f754",
  },
};

export function hippoPalette(skin: HippoSkinId): HippoPalette {
  return HIPPO_PALETTES[skin] ?? HIPPO_PALETTES.pink;
}
