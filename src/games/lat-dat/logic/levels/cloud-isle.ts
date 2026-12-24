// "Đảo Mây": a chain of floating islands along +Z. All numbers are metres; boxes are centre + full size.
export type Vec = [number, number, number];
export type Block = { yaw?: number; pitch?: number; paint?: string; at: Vec; size: Vec; tone: "grass" | "stone" | "wood" | "gate" };
export type Region = { min: Vec; max: Vec };
export type Checkpoint = { spawn: Vec; yaw: number; zone: Region };
export type Wing = "kite" | "parasol" | "glider";
export type PropSpec = { wing?: Wing; id: string; kind: "box"; at: Vec; size: Vec; mass: number; tone: "crate" | "weight" };
export type Sign = { at: Vec; yaw: number; lines: string[] };

export type Deck = { id: string; kind: "lever" | "balance" | "ice" | "catch" | "step" | "launch"; at: Vec; size: Vec; pitch?: number };
export type Station = { id: string; near: Vec; far: Vec; board: string; lever: string; launcher: string; unlock: number; supply: string };
export type Machine = {
  id: string; kind: "raft" | "wheel" | "basket" | "ferry" | "sink" | "ring" | "shutter" | "cart" | "lock" | "ram" | "sweeper";
  section?: number; yaw?: number; pitch?: number;
  at: Vec; size: Vec; travel: number;
};
export type Breeze = { at: Vec; radius: number; height: number; flow: Vec };
export type RelayGate = {id:string; section:number; blue:Vec; gold:Vec; supply:string};
export type CloudRoute = {
  gates: RelayGate[];
  names: string[];
  wind: Breeze[];
  machines: Machine[];
  marks: Vec[];
};
export type Level = {
  route?: CloudRoute;
  id: string;
  revision: number;
  coop: boolean;
  decks: Deck[];
  stations: Station[];
  name: string;
  killY: number;
  blocks: Block[];
  checkpoints: Checkpoint[];
  goal: Region;
  props: PropSpec[];
  door: { at: Vec; size: Vec; drop: number; speed: number };
  plate: { at: Vec; size: Vec; needMass: number };
  swing: { pivot: Vec; length: number; bar: number; mass: number };
  signs: Sign[];
};

// Checkpoint zones test the pelvis, which floats ~1 m above the feet.
const zone = (x: number, floor: number, z0: number, z1: number): Region => ({ min: [-x, floor - 0.5, z0], max: [x, floor + 3, z1] });

// Original kit reference and shared geometry for the three revision-1 courses.
// The playable cloud course is assembled separately in cloud-route.ts.
export const cloudIsle: Level = {
  id: "cloud", revision: 1, coop: false, decks: [], stations: [],
  name: "Đảo Mây",
  killY: -10,
  blocks: [
    // 1. Spawn island and a first gap to jump.
    { at: [0, -1, 0], size: [10, 2, 12], tone: "grass" },
    { at: [0, -1, 11.8], size: [8, 2, 8.4], tone: "grass" },
    // 2. A ledge at shoulder height: grab and haul up.
    { at: [0, -0.2, 21], size: [8, 3.6, 10], tone: "grass" },
    // 3. A wall too tall to reach without the crate.
    { at: [0, 2.3, 33], size: [9, 5, 14], tone: "grass" },
    // 4. Gate: two walls and a lintel; the door between them sinks while the plate is pressed.
    { at: [-3.25, 6.5, 36], size: [2.5, 3.4, 0.6], tone: "gate" },
    { at: [3.25, 6.5, 36], size: [2.5, 3.4, 0.6], tone: "gate" },
    { at: [0, 7.6, 36], size: [4, 1.2, 0.6], tone: "gate" },
    // 5. Chasm, then the lower goal island.
    { at: [0, 1.1, 51.5], size: [10, 5, 13], tone: "grass" },
    // Swing beam posts.
    { at: [-3.4, 7.2, 42.5], size: [0.5, 5.2, 0.5], tone: "wood" },
    { at: [3.4, 7.2, 42.5], size: [0.5, 5.2, 0.5], tone: "wood" },
    { at: [0, 10, 42.5], size: [7.3, 0.4, 0.4], tone: "wood" },
  ],
  checkpoints: [
    { spawn: [0, 0, -3], yaw: 0, zone: zone(5, 0, -6, 6) },
    { spawn: [0, 0, 9], yaw: 0, zone: zone(4, 0, 8.2, 16) },
    { spawn: [0, 1.6, 18], yaw: 0, zone: zone(4, 1.6, 16.6, 26) },
    { spawn: [0, 4.8, 28], yaw: 0, zone: zone(4.5, 4.8, 26.6, 40) },
    { spawn: [0, 3.6, 47], yaw: 0, zone: zone(5, 3.6, 45.4, 58) },
  ],
  goal: { min: [-1.6, 3.6, 53.4], max: [1.6, 6.4, 54.6] },
  props: [
    { id: "crate", kind: "box", at: [1.8, 2.25, 22.5], size: [1.2, 1.2, 1.2], mass: 22, tone: "crate" },
    { id: "weight", kind: "box", at: [-2.6, 5.25, 30], size: [0.8, 0.8, 0.8], mass: 18, tone: "weight" },
  ],
  door: { at: [0, 5.9, 36], size: [4, 2.2, 0.4], drop: 2.3, speed: 1.6 },
  plate: { at: [2.6, 4.85, 32], size: [1.6, 0.1, 1.6], needMass: 15 },
  swing: { pivot: [0, 9.75, 42.5], length: 3.2, bar: 1.1, mass: 9 },
  signs: [
    { at: [-3.2, 0, 2], yaw: 0, lines: ["W A S D: đi", "SPACE: nhảy", "Chuột: nhìn quanh"] },
    { at: [-3, 0, 12.5], yaw: 0, lines: ["Giữ chuột TRÁI / PHẢI", "để bám bằng tay trái / phải", "Nhìn lên để giơ tay, kéo chuột xuống để leo"] },
    { at: [-3.2, 1.6, 21], yaw: 0, lines: ["Tường cao quá?", "Bám thùng gỗ và kéo nó lại gần"] },
    { at: [-3.6, 4.8, 33], yaw: 0, lines: ["Cổng chỉ mở khi", "có thứ đủ nặng đè lên nút"] },
    { at: [-3.8, 4.8, 39], yaw: 0, lines: ["Bám xà, đu lấy đà", "rồi thả tay đúng lúc"] },
  ],
};
