import { cloudAdventure } from "./cloud-route";
import { cloudIsle, type Deck, type Level, type Station } from "./cloud-isle";

// Each bridge owns its reset area, switches and a return route below the beam.
function crossing(id: string, z: number, floor: number, supply: string, unlock: number) {
  const station: Station = {
    id,
    lever: id + "-lever",
    board: id + "-beam",
    launcher: id + "-launch",
    unlock,
    supply,
    near: [-1.9, floor + 0.05, z - 6.6],
    far: [-1.4, floor + 0.05, z + 6.6],
  };
  const decks: Deck[] = [
    { id: station.lever, kind: "lever", at: [2.55, floor + 0.81, z - 7], size: [0.24, 1.35, 0.24] },
    { id: station.launcher, kind: "launch", at: [-3.35, floor - 0.15, z - 4], size: [2.2, 0.3, 1.95] },
    { id: station.board, kind: "balance", at: [0, floor - 0.15, z], size: [3.8, 0.3, 9.8] },
    { id: id + "-net", kind: "catch", at: [0, floor - 4.15, z], size: [10, 0.3, 10] },
  ];
  for (let i = 0; i < 8; i++)
    decks.push({
      id: id + "-step-" + i,
      kind: "step",
      at: [3.6, floor - 3.65 + i * 0.45, z + 3.8 - i * 1.13],
      size: [2, 0.2, 1.1],
    });
  return { station, decks };
}

function relay(coop: boolean, ice: boolean): Level {
  const src = cloudIsle;
  const h = ice ? 6 : 4.8;
  const bridge = crossing("mill", 11, h, "crate", 1);
  const decks = bridge.decks;
  if (ice)
    decks.push({ id: "slide", kind: "ice", at: [0, 5.25, 23], size: [8, 0.3, Math.hypot(6, 1.2)], pitch: Math.atan(0.2) });
  return {
    ...src,
    id: ice ? "glacier" : coop ? "relay" : "practice",
    coop,
    name: ice ? "Đèo Băng" : coop ? "Trạm Kéo Mây" : "Bến Gỗ",
    stations: [bridge.station],
    decks,
    blocks: [
      { at: [0, h - 1, 0], size: [10, 2, 12], tone: "grass" },
      { at: [0, h - 1, ice ? 18 : 21], size: [9, 2, ice ? 4 : 10], tone: "grass" },
      ...src.blocks.filter((block) => block.at[2] > 26),
    ],
    props: src.props.map((p) => (p.id === "crate" ? { ...p, at: [-0.35, h + 0.65, 1.8] } : p)),
    checkpoints: [
      { spawn: [0, h, -3], yaw: 0, zone: { min: [-5, h - 0.4, -6], max: [5, h + 3, 6] } },
      { spawn: [0, h, 18.9], yaw: 0, zone: { min: [-4, h - 0.4, 16.3], max: [4, h + 3, 20] } },
      ...src.checkpoints.slice(-2),
    ],
    signs: [
      {
        at: [-3.5, h, 0],
        yaw: 0,
        lines: coop
          ? ["Hai người giữ hai nút", "Một người đứng nút gần", "Bạn qua ván tới nút xa"]
          : ["Kéo thùng đè nút gần", "Qua ván đứng nút xa", "Giữ để khóa cầu"],
      },
      { at: [-4.1, h, 4.4], yaw: 0, lines: ["Đệm phóng", "Giữ nút gần", "Bạn bước lên đệm"] },
      { at: [3.8, h, 2.5], yaw: 0, lines: ["Kéo nghiêng cần", "thay cho nút gần"] },
      ...src.signs.filter((s) => s.at[2] > 26),
    ],
  };
}

export function validateLevel(level: Level) {
  const ids = [...level.props, ...level.decks, ...level.stations].map((p) => p.id).concat("door", "swing");
  if (new Set(ids).size !== ids.length) throw new Error("Trùng mã vật thể");
  for (const s of level.stations) {
    if (
      !level.decks.some((d) => d.id === s.lever && d.kind === "lever") ||
      !level.decks.some((d) => d.id === s.board && d.kind === "balance") ||
      !level.decks.some((d) => d.id === s.launcher && d.kind === "launch") ||
      !level.props.some((p) => p.id === s.supply) ||
      !level.checkpoints[s.unlock] ||
      s.unlock < 1
    )
      throw new Error("Liên kết cầu không hợp lệ");
  }
  // Freeze the wire order by logical ID, independent of module declaration order.
  const order = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return {
    ...level,
    props: [...level.props].sort(order),
    decks: [...level.decks].sort(order),
    stations: [...level.stations].sort(order),
  };
}

export const courses = [cloudAdventure(), relay(false, false), relay(true, false), relay(true, true)].map(validateLevel);
export function course(id: unknown, online = true) {
  return courses.find((m) => m.id === id && (online || !m.coop)) ?? courses[0];
}
