import { buildRelays } from "./cloud-relays";
import { cloudIsle as kit, type Block, type Level, type Vec, type Wing, type Machine, type Breeze } from "./cloud-isle";
import { buildPaths } from "./cloud-paths";

// The first sixteen indices run along the ridge. Side islands are addressed separately.
export const ports: [string, Vec, number, number][] = [
  ["Sân cờ", [0, 0, 0], 24, 18],
  ["Ga diều", [0, 3, 22], 22, 18],
  ["Cầu bè", [-11, 5, 45], 26, 20],
  ["Đồi ống gió", [0, 9, 76], 30, 20],
  ["Hiên chắn gió", [2, 11, 101], 24, 20],
  ["Chân tháp", [-4, 14, 129], 30, 26],
  ["Vòng cánh", [-20, 21, 161], 30, 28],
  ["Sân khí cầu", [0, 24, 198], 34, 26],
  ["Kho bao cát", [5, 25, 232], 28, 24],
  ["Ụ khí cầu", [0, 28, 267], 36, 30],
  ["Bến trôi", [-24, 37, 304], 32, 26],
  ["Cửa mây", [0, 42, 346], 36, 26],
  ["Bậc đảo", [-6, 45, 379], 27, 22],
  ["Đài đón gió", [0, 54, 413], 30, 24],
  ["Vòng xoáy", [-22, 49, 447], 32, 26],
  ["Hải đăng", [0, 60, 490], 40, 34],
  ["Tổ sáo", [20, 1, 48], 14, 13],
  ["Sau thác mây", [24, 12, 162], 18, 16],
  ["Vườn neo", [29, 31, 306], 18, 18],
  ["Đài ngắm sao", [26, 51, 448], 18, 16],
];

const hints = [
  ["WASD: đi • Space: nhảy", "Giữ chuột trái / phải để bám", "Theo cờ vàng tới Ga diều"],
  ["Giữ quai diều rồi đi tới", "WASD để lái • Buông để đáp", "Trái: tổ sáo • Phải: bè"],
  ["Nhảy qua thanh sọc đỏ", "Bạn ở Tổ sáo giúp hãm búa"],
  ["Bắt gió nâng lên đồi", "Nhìn cờ để chọn hướng"],
  ["Bám xà khi gió thổi", "Đi vòng qua tấm chắn"],
  ["Phải: vòng cánh", "Trái: sau thác mây", "Ván vàng phóng lên cao"],
  ["Bám cánh quay", "Bạn đứng nút để hãm"],
  ["Đáp bằng ô", "Tới kho bao cát"],
  ["Đẩy bao lên bàn cân", "Để bao lại cho bạn qua"],
  ["Bỏ bớt tải để bay lên", "Trái: vườn neo • Phải: bến"],
  ["Canh búa qua rồi nhảy", "Vườn neo giúp hãm búa"],
  ["Đợi cửa nâng", "Canh nhịp tới bậc đảo"],
  ["Đảo lún theo tải", "Lần lượt qua hoặc cùng nhảy"],
  ["Giữ hai tay lái cánh", "Trái: đài sao • Phải: xoáy"],
  ["Bắt gió ở vành ngoài", "Ngắm hiên dưới hải đăng"],
  ["Lượn lên vành xoay", "Chạm vòng sáng để về đích"],
  ["Tổ sáo • A", "Theo luồng gió lên đồi"],
  ["Sau thác mây • B", "Lên cao rồi lượn về bến"],
  ["Vườn neo • C", "Đón gió về cửa mây"],
  ["Đài ngắm sao • D", "Tìm hiên dưới đèn"],
];

export function cloudAdventure(): Level {
  const wind: Breeze[] = [],
    machines: Machine[] = [],
    marks: Vec[] = [];
  const blocks: Block[] = [],
    props: Level["props"] = [],
    signs: Level["signs"] = [];
  const rack = (i: number, wing: Wing, n: number) => {
    const [, [x, y, z], , d] = ports[i];
    for (let k = 0; k < n; k++) {
      const px = x + (k - (n - 1) / 2) * 3.7;
      props.push({
        id: wing + "-" + i + "-" + k,
        at: [px, y + 1.35, z + d / 2 - 3.4],
        kind: "box",
        tone: "weight",
        wing,
        mass: wing === "kite" ? 6 : wing === "glider" ? 8 : 2.5,
        size: [1.56, 0.14, 0.14],
      });
    }
  };
  const checkpoints = ports.map(([, [x, y, z], w, d], i) => {
    blocks.push({
      tone: "grass",
      paint: i >= 16 ? "#b6a6db" : ["#a5cb72", "#d9bf87", "#b5bf91", "#bdc5e1"][Math.floor(i / 4)],
      at: [x, y - 1, z],
      size: [w, 2, d],
    });
    const exit = i < 16 && i % 4 === 3;
    signs.push({
      at: [x - 4.4, y, z - (exit ? 4.5 : 0.4)],
      yaw: 0,
      lines: exit ? ["Giữ hai nút cùng lúc", "Đẩy bao hoặc nhờ bạn", "Đảo tím giữ nút xanh"] : hints[i],
    });
    const off = i === 0 ? -3 : -1;
    return {
      spawn: [x, y, z + off] as Vec,
      yaw: 0,
      zone: { min: [x - w / 2, y - 0.4, z - d / 2] as Vec, max: [x + w / 2, y + 3, z + d / 2] as Vec },
    };
  });
  for (const i of [1, 3, 9, 11, 13]) rack(i, i === 13 ? "glider" : "kite", 4);
  for (const i of [5, 6, 7, 12, 16, 18]) rack(i, "parasol", 2);
  for (const i of [10, 14, 15, 19]) rack(i, "glider", i === 15 ? 4 : 2);
  rack(17, "kite", 2);
  // Use the actual baked gate, scale, swing and crates at the warehouse and windbreak.
  blocks.push(
    ...kit.blocks
      .filter((b) => b.tone === "gate")
      .map((b) => ({ ...b, at: [b.at[0] + 5, b.at[1] + 20.2, 239] as Vec })),
  );
  for (const x of [-5.5, 5.5])
    blocks.push({ tone: "stone", at: [5 + x, 26.55, 239], size: [3, 3.1, 0.65], paint: "#397e83" });
  blocks.push(
    ...kit.blocks.filter((b) => b.tone === "wood").map((b) => ({ ...b, at: [b.at[0] + 2, b.at[1] + 6.2, 107] as Vec })),
  );
  props.push({ ...kit.props[0], at: [-3, 0.65, 3] }, { ...kit.props[1], at: [5, 25.45, 235] });
  for (const x of [-1, 1]) props.push({ ...kit.props[1], id: "ballast" + x, at: [-10 + x * 1.65, 28.45, 287] });
  buildPaths(ports, blocks, wind, machines, marks);
  const gates = buildRelays(ports, blocks, machines, props);
  return {
    ...kit,
    revision: 3,
    blocks,
    props,
    signs,
    checkpoints,
    route: { gates, names: ports.map((p) => p[0]), wind, machines, marks },
    goal: { min: [-1.6, 64, 524], max: [1.6, 67, 527] },
    swing: { ...kit.swing, pivot: [2, 15.95, 107] },
    plate: { ...kit.plate, at: [7.6, 25.05, 235] },
    door: { ...kit.door, at: [5, 26.1, 239] },
  };
}
