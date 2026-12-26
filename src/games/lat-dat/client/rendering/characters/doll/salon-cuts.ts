import type { salonStyle } from "../../../../logic/look";
import type { Cut } from "./natural-hair";
import type { HairBuilder } from "./hair-sculpt";

type Style = ReturnType<typeof salonStyle>;
const short = { fringe: 0.45, temple: 0.08, nape: -0.21, part: 0, lift: 0.04, sweep: 0, ripple: 0.024, fullness: 0.053 };
const styles: Record<Style, Cut> = {
  "Layer mai dài": { ...short, temple: -0.26, nape: -0.65, fringe: 0.34, fullness: 0.153, ripple: 0.07, quiff: 0.116, sweep: 0.28, waves: 0.3 },
  "Mái xéo dài": { ...short, temple: -0.92, nape: -1.2, fringe: 0.29, part: -0.47, lift: 0.25, sweep: 0.98, fullness: 0.147, waves: 0.32, flare: 0.231 },
  "Bob tỉa đuôi": { ...short, temple: -0.71, nape: -0.864, fringe: 0.354, part: 0.188, lift: 0.209, ripple: 0.048, fullness: 0.087, flare: 0.41, sweep: -0.42 },
  "Tóc bồng ngắn": { ...short, temple: -0.11, nape: -0.3, fringe: 0.414, fullness: 0.144, cloud: 0.139, curls: 0.052, ripple: 0.078 },
  "Side part 6/4": { ...short, temple: -0.23, nape: -0.4, part: -0.31, lift: 0.29, fringe: 0.29, sweep: 0.92, fullness: 0.108, quiff: 0.074 },
  "Undercut rẽ ngôi 6/4": { ...short, part: 0.19, lift: 0.235, fringe: 0.275, curtain: 0.154, sweep: -0.39, temple: 0.15, nape: -0.085 },
  "Undercut vuốt dựng": { ...short, fringe: 0.515, temple: 0.19, nape: 0, sweep: -0.43, quiff: 0.115 },
  "Xoăn sóng ngắn": { ...short, curls: 0.115, ringlets: 0.178, waves: 0.25, cloud: 0.062, fullness: 0.115, fringe: 0.384, temple: -0.328, nape: -0.51, ripple: 0.074 },
  "Tóc xù tròn": { ...short, cloud: 0.23, curls: 0.135, ringlets: 0.217, fullness: 0.185, fringe: 0.44, temple: -0.44, nape: -0.64, ripple: 0.054 },
  "Buzz cut": { ...short, fringe: 0.61, temple: 0.205, fullness: 0.018, ripple: 0.005, lift: 0 },
  "Mullet": { ...short, nape: -1.09, temple: -0.061, fullness: 0.094, waves: 0.17, flare: 0.13, sweep: 0.52, quiff: 0.096 },
  "Tết đôi": { ...short, temple: -0.19, nape: -0.59, fringe: 0.356, lift: 0.231, curtain: 0.084 },
  "Búi thấp": { ...short, fringe: 0.396, temple: -0.23, nape: -0.53, sweep: 0.511, lift: 0.18, part: -0.39 },
  "French crop": { ...short, blunt: true, fringe: 0.327, temple: 0.105, nape: -0.147, fullness: 0.086, ripple: 0.042 },
};

export function addSalonCut(b: HairBuilder, style: Style, free: boolean) {
  const cut = styles[style];
  b.crown(!free && style === "Tóc xù tròn" ? { ...cut, ringlets: 0.094, cloud: 0.13, fullness: 0.094 } : cut);
  if (style === "Layer mai dài" || style === "Bob tỉa đuôi") {
    const bob = style === "Bob tỉa đuôi";
    for (const s of [-1, 1]) {
      b.plushTube([[s*0.79,0.592,0.51], [s*0.977,0.083,0.68], [s*0.89,-0.538,0.613],
        [s*(bob ? 1.146 : 0.742),bob ? -0.681 : -0.938,bob ? 0.301 : 0.53]],
        [[0.159,0.117],[0.175,0.166],[0.117,0.115],[0.035,0.04]]);
    }
  } else if (style === "Mái xéo dài" && free) {
    for (const offset of [0,0.22]) {
      b.plushTube([[-0.44,0.815,0.781], [0.36+offset,0.617,1.115], [0.746+offset,0.257,0.97], [0.712+offset,-0.37,0.746]],
        [[0.135,0.075],[0.253,0.146],[0.154,0.089],[0.05,0.049]]);
    }
  } else if (style === "Tết đôi") {
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const twist = i % 2 ? -1 : 1;
      b.oval(s * (0.991 + 0.046 * twist), 0.04 - 0.211 * i, -0.229, 0.201 - 0.016 * i, 0.224 - 0.013 * i, 0.194 - 0.015 * i, 0.088 * s * twist);
    }
  } else if (style === "Búi thấp") {
    b.oval(0, -0.393, -0.968, 0.532, 0.389, 0.356, 0.085);
    b.oval(0.139, -0.443, -1.126, 0.261, 0.272, 0.226, -0.135);
  } else if (free && style === "Undercut rẽ ngôi 6/4") {
    for (const s of [-1, 1]) {
      b.plushTube([[0.15, 0.938, 0.639], [s * 0.327, 0.741, 1.17], [s * 0.641, 0.312, 1.035], [s * 0.776, 0.078, 0.79]],
        [[0.15, 0.1], [0.215, 0.122], [0.12, 0.09], [0.061, 0.043]], true);
    }
  }
}
