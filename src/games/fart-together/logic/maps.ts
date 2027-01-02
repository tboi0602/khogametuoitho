import { compileCourse, type CourseBlueprint } from "./course";
import type { CourseData, CourseId } from "./types";

// Metric unit: Raft radius R = 54px (1–4p), 60px (5–6p), 66px (7–8p).
// Every chokepoint guarantees halfWidth >= 134px (width >= 268px > 2.0 * 132px) so even 8-player mega-rafts
// never softlock, while demanding crisp team braking, counter-steering, and synchronized sustained bursts!
// Each epic course spans ~29,000–34,500px (9–10 distinct comedy-chaos acts & checkpoints!).

const JUNGLE_RAPIDS: CourseBlueprint = {
  id: "jungle-rapids",
  name: "Đại Giang Rừng Rậm",
  subtitle: "9 chặng siêu dài · Nấm pinball, mạch nước Geyser, thác ngược, cối xay & 3 đợt cá sấu rượt",
  difficultyLabel: "Trung bình",
  lengthLabel: "Siêu dài · 9 Checkpoint",
  theme: "jungle",
  nodes: [
    // Act 1: Calm lagoon start -> S-curve pinball mushroom garden
    { x: 0, y: 0, halfWidth: 255, current: 28 },
    { x: 0, y: -660, halfWidth: 228, current: 50 },
    { x: 260, y: -1340, halfWidth: 205, current: 66 },
    { x: 580, y: -2020, halfWidth: 188, current: 76, leftHazard: "spikes" },
    { x: 280, y: -2720, halfWidth: 235, current: 40 }, // CP 1 ~0.095
    // Act 2: Spike bends + Geyser surprise + first rhythmic gate
    { x: -260, y: -3420, halfWidth: 186, current: 74, rightHazard: "spikes" },
    { x: -600, y: -4120, halfWidth: 174, current: 84, leftHazard: "spikes", rightHazard: "spikes" },
    { x: -280, y: -4840, halfWidth: 196, current: 72, crossCurrent: 38 },
    { x: 180, y: -5540, halfWidth: 235, current: 38 }, // CP 2 ~0.195
    // Act 3: Dual Windmill Alley & Spike Rocks
    { x: 580, y: -6260, halfWidth: 208, current: 70, leftHazard: "spikes" },
    { x: 420, y: -6980, halfWidth: 196, current: 78, rightHazard: "spikes" },
    { x: -80, y: -7680, halfWidth: 182, current: 80, leftHazard: "spikes", rightHazard: "spikes" },
    { x: -460, y: -8380, halfWidth: 235, current: 38 }, // CP 3 ~0.295
    // Act 4: Twin Whirlpools + Cross-current + Crocodile Ambush #1!
    { x: -240, y: -9100, halfWidth: 225, current: 84, crossCurrent: -44 },
    { x: 240, y: -9820, halfWidth: 196, current: 96, leftHazard: "spikes" },
    { x: 600, y: -10540, halfWidth: 186, current: 102, rightHazard: "spikes" },
    { x: 220, y: -11260, halfWidth: 235, current: 40 }, // CP 4 ~0.395
    // Act 5: Upstream Waterfall Climb + Triple Spike-Gate Brake Gauntlet!
    { x: -260, y: -11960, halfWidth: 192, current: -50 }, // UPSTREAM! Team fart uphill!
    { x: -540, y: -12680, halfWidth: 164, current: 68, leftHazard: "spikes", rightHazard: "spikes" },
    { x: -160, y: -13400, halfWidth: 160, current: 74, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 280, y: -14100, halfWidth: 235, current: 38 }, // CP 5 ~0.495
    // Act 6: Geyser Cross-Current Canyon
    { x: 620, y: -14820, halfWidth: 196, current: 78, crossCurrent: 46 },
    { x: 320, y: -15540, halfWidth: 180, current: 84, leftHazard: "spikes" },
    { x: -220, y: -16260, halfWidth: 184, current: 86, crossCurrent: -46, rightHazard: "spikes" },
    { x: -560, y: -16960, halfWidth: 235, current: 40 }, // CP 6 ~0.595
    // Act 7: Whirlpool Tornado Tunnel & Crocodile Ambush #2!
    { x: -280, y: -17680, halfWidth: 220, current: 92 },
    { x: 220, y: -18400, halfWidth: 210, current: 102, leftHazard: "spikes" },
    { x: 580, y: -19120, halfWidth: 182, current: 108, rightHazard: "spikes" },
    { x: 180, y: -19840, halfWidth: 235, current: 40 }, // CP 7 ~0.695
    // Act 8: Upstream Double-Mill Pinball Fortress
    { x: -320, y: -20540, halfWidth: 192, current: -54 },
    { x: -600, y: -21260, halfWidth: 205, current: 76, leftHazard: "spikes" },
    { x: -180, y: -21980, halfWidth: 174, current: 86, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 340, y: -22700, halfWidth: 180, current: 88, rightHazard: "spikes" },
    { x: 520, y: -23420, halfWidth: 235, current: 40 }, // CP 8 ~0.81
    // Act 9: Giant Crocodile Finale Chase through Z-Curves, Gates & Geysers!
    { x: 120, y: -24140, halfWidth: 190, current: 104 },
    { x: -380, y: -24860, halfWidth: 174, current: 112, leftHazard: "spikes" },
    { x: -120, y: -25580, halfWidth: 168, current: 116, rightHazard: "spikes" },
    { x: 360, y: -26300, halfWidth: 168, current: 118, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 220, y: -27020, halfWidth: 225, current: 80 }, // CP 9 ~0.925 (final sprint)
    { x: 0, y: -27760, halfWidth: 245, current: 48 },
    { x: 0, y: -28520, halfWidth: 270, current: 28 },
  ],
  checkpointProgress: [0.095, 0.195, 0.295, 0.395, 0.495, 0.595, 0.695, 0.81, 0.925],
  bumpers: [
    // Act 1
    { progress: 0.036, lateral: -0.35, radius: 36, kind: "mushroom" },
    { progress: 0.058, lateral: 0.34, radius: 36, kind: "mushroom" },
    { progress: 0.078, lateral: -0.08, radius: 34, kind: "barrel" },
    // Act 2
    { progress: 0.125, lateral: 0.34, radius: 32, kind: "spike-rock" },
    { progress: 0.165, lateral: -0.32, radius: 35, kind: "mushroom" },
    // Act 3
    { progress: 0.225, lateral: -0.38, radius: 32, kind: "spike-rock" },
    { progress: 0.262, lateral: 0.36, radius: 32, kind: "spike-rock" },
    { progress: 0.28, lateral: -0.2, radius: 34, kind: "barrel" },
    // Act 4
    { progress: 0.342, lateral: 0.28, radius: 35, kind: "mushroom" },
    { progress: 0.372, lateral: -0.3, radius: 32, kind: "barrel" },
    // Act 5
    { progress: 0.422, lateral: 0.0, radius: 36, kind: "mushroom" },
    { progress: 0.478, lateral: -0.34, radius: 30, kind: "spike-rock" },
    // Act 6
    { progress: 0.525, lateral: 0.3, radius: 35, kind: "mushroom" },
    { progress: 0.558, lateral: -0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.578, lateral: 0.22, radius: 34, kind: "barrel" },
    // Act 7
    { progress: 0.638, lateral: -0.26, radius: 34, kind: "mushroom" },
    { progress: 0.672, lateral: 0.3, radius: 32, kind: "spike-rock" },
    // Act 8
    { progress: 0.73, lateral: -0.28, radius: 36, kind: "mushroom" },
    { progress: 0.768, lateral: 0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.79, lateral: -0.24, radius: 34, kind: "barrel" },
    // Act 9 finale
    { progress: 0.842, lateral: -0.28, radius: 34, kind: "mushroom" },
    { progress: 0.875, lateral: 0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.905, lateral: -0.24, radius: 34, kind: "barrel" },
    { progress: 0.942, lateral: 0.24, radius: 35, kind: "mushroom" },
    { progress: 0.955, lateral: -0.24, radius: 32, kind: "spike-rock" },
  ],
  whirlpools: [
    { progress: 0.145, lateral: -0.26, radius: 138, spinDir: 1, strength: 185 },
    { progress: 0.315, lateral: -0.32, radius: 145, spinDir: 1, strength: 205 },
    { progress: 0.335, lateral: 0.32, radius: 145, spinDir: -1, strength: 205 },
    { progress: 0.44, lateral: 0.25, radius: 135, spinDir: -1, strength: 190 },
    { progress: 0.618, lateral: -0.3, radius: 145, spinDir: 1, strength: 210 },
    { progress: 0.648, lateral: 0.3, radius: 145, spinDir: -1, strength: 210 },
    { progress: 0.78, lateral: 0.0, radius: 142, spinDir: 1, strength: 200 },
    { progress: 0.89, lateral: 0.0, radius: 144, spinDir: -1, strength: 205 },
  ],
  gates: [
    { progress: 0.112, lateral: 0, barHalfFraction: 0.38, thickness: 18, amplitudeFraction: 0.54, period: 3.1, phase: 0, lethal: false },
    { progress: 0.176, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.52, period: 2.7, phase: 1.0, lethal: true },
    { progress: 0.272, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.54, period: 2.5, phase: 0.3, lethal: true },
    // Triple gate brake gauntlet in Act 5
    { progress: 0.452, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.5, phase: 0, lethal: true },
    { progress: 0.466, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.5, phase: Math.PI, lethal: true },
    { progress: 0.48, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.54, period: 2.3, phase: 1.2, lethal: true },
    // Act 6 & 8 & Finale gates
    { progress: 0.568, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.54, period: 2.4, phase: 0.6, lethal: true },
    { progress: 0.774, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.3, phase: 0, lethal: true },
    { progress: 0.882, lateral: 0, barHalfFraction: 0.38, thickness: 19, amplitudeFraction: 0.56, period: 2.2, phase: 0.5, lethal: true },
    { progress: 0.948, lateral: 0, barHalfFraction: 0.38, thickness: 19, amplitudeFraction: 0.56, period: 2.1, phase: 1.4, lethal: true },
  ],
  windmills: [
    { progress: 0.232, lateral: 0.0, bladeLength: 102, bladeRadius: 15, speed: 1.38 },
    { progress: 0.255, lateral: 0.14, bladeLength: 98, bladeRadius: 15, speed: -1.52 },
    { progress: 0.542, lateral: -0.1, bladeLength: 100, bladeRadius: 15, speed: 1.55 },
    { progress: 0.742, lateral: 0.0, bladeLength: 106, bladeRadius: 16, speed: -1.62 },
    { progress: 0.76, lateral: 0.12, bladeLength: 100, bladeRadius: 15, speed: 1.68 },
    { progress: 0.858, lateral: 0.0, bladeLength: 102, bladeRadius: 15, speed: 1.55 },
  ],
  geysers: [
    { progress: 0.155, lateral: 0.22, radius: 66, period: 3.3, phase: 0.4, lethal: false },
    { progress: 0.355, lateral: 0.0, radius: 70, period: 3.0, phase: 1.2, lethal: false },
    { progress: 0.515, lateral: -0.24, radius: 68, period: 2.9, phase: 0.0, lethal: false },
    { progress: 0.532, lateral: 0.24, radius: 68, period: 2.9, phase: 1.45, lethal: false },
    { progress: 0.66, lateral: 0.0, radius: 72, period: 2.8, phase: 0.8, lethal: false },
    { progress: 0.72, lateral: 0.22, radius: 68, period: 3.0, phase: 0.2, lethal: false },
    { progress: 0.832, lateral: -0.2, radius: 68, period: 2.7, phase: 0.6, lethal: false },
    { progress: 0.915, lateral: 0.18, radius: 70, period: 2.6, phase: 1.5, lethal: false },
  ],
  chilis: [
    { progress: 0.072, lateral: 0.42 },
    { progress: 0.185, lateral: -0.42 },
    { progress: 0.305, lateral: 0.0 },
    { progress: 0.408, lateral: 0.42 },
    { progress: 0.508, lateral: -0.42 },
    { progress: 0.608, lateral: 0.0 },
    { progress: 0.708, lateral: 0.4 },
    { progress: 0.82, lateral: 0.0 },
    { progress: 0.932, lateral: 0.38 },
  ],
  crocZones: [
    { id: "jungle-croc-1", startProgress: 0.33, endProgress: 0.39, speed: 245 },
    { id: "jungle-croc-2", startProgress: 0.625, endProgress: 0.69, speed: 258 },
    { id: "jungle-croc-3", startProgress: 0.82, endProgress: 0.955, speed: 272 },
  ],
};

const MILL_GORGE: CourseBlueprint = {
  id: "mill-gorge",
  name: "Hẻm Cối Xay Điên Cuồng",
  subtitle: "10 chặng hẹp · Cối xay liên hoàn, xoáy kép, cửa gai sinh đôi, thác ngược & 3 đợt cá sấu",
  difficultyLabel: "Khó",
  lengthLabel: "Rất dài · 10 Checkpoint",
  theme: "mill",
  nodes: [
    { x: 0, y: 0, halfWidth: 248, current: 35 },
    { x: 0, y: -680, halfWidth: 196, current: 68 },
    { x: -340, y: -1360, halfWidth: 176, current: 80, rightHazard: "spikes" },
    { x: -620, y: -2060, halfWidth: 170, current: 86, leftHazard: "spikes", rightHazard: "spikes" },
    { x: -240, y: -2780, halfWidth: 230, current: 38 }, // CP 1 ~0.085
    // Act 2: Mill Canyon 1
    { x: 280, y: -3480, halfWidth: 208, current: 78, crossCurrent: -44 },
    { x: 640, y: -4200, halfWidth: 180, current: 88, leftHazard: "spikes" },
    { x: 280, y: -4920, halfWidth: 176, current: 90, rightHazard: "spikes" },
    { x: -180, y: -5640, halfWidth: 230, current: 38 }, // CP 2 ~0.175
    // Act 3: Twin Whirlpools + Narrow Squeeze
    { x: -600, y: -6360, halfWidth: 215, current: 76 },
    { x: -340, y: -7100, halfWidth: 150, current: 88, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 180, y: -7820, halfWidth: 154, current: 92, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 520, y: -8540, halfWidth: 230, current: 38 }, // CP 3 ~0.27
    // Act 4: Upstream + Geyser Storm
    { x: 240, y: -9260, halfWidth: 196, current: -56 },
    { x: -280, y: -9980, halfWidth: 186, current: 84, crossCurrent: 48, rightHazard: "spikes" },
    { x: -600, y: -10720, halfWidth: 176, current: 94, leftHazard: "spikes" },
    { x: -180, y: -11440, halfWidth: 230, current: 40 }, // CP 4 ~0.36
    // Act 5: Triple Gate Brake Gauntlet
    { x: 320, y: -12160, halfWidth: 168, current: 84, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 580, y: -12900, halfWidth: 162, current: 92, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 140, y: -13640, halfWidth: 196, current: 88, crossCurrent: -46 },
    { x: -280, y: -14360, halfWidth: 230, current: 38 }, // CP 5 ~0.455
    // Act 6: Crocodile Mill Chase #1
    { x: -580, y: -15100, halfWidth: 190, current: 104 },
    { x: -120, y: -15840, halfWidth: 176, current: 110, leftHazard: "spikes" },
    { x: 380, y: -16580, halfWidth: 172, current: 114, rightHazard: "spikes" },
    { x: 160, y: -17320, halfWidth: 230, current: 42 }, // CP 6 ~0.55
    // Act 7: Giant Cross-Mill Rapids
    { x: -340, y: -18060, halfWidth: 205, current: 86, crossCurrent: 48 },
    { x: -580, y: -18800, halfWidth: 184, current: 92, leftHazard: "spikes" },
    { x: -80, y: -19540, halfWidth: 178, current: 94, rightHazard: "spikes" },
    { x: 420, y: -20280, halfWidth: 230, current: 40 }, // CP 7 ~0.645
    // Act 8: Upstream Whirlpool Staircase
    { x: 220, y: -21020, halfWidth: 192, current: -60 },
    { x: -260, y: -21760, halfWidth: 210, current: 84, leftHazard: "spikes" },
    { x: -560, y: -22500, halfWidth: 166, current: 96, leftHazard: "spikes", rightHazard: "spikes" },
    { x: -120, y: -23240, halfWidth: 230, current: 40 }, // CP 8 ~0.74
    // Act 9: Crocodile Double-Gate Rush #2
    { x: 380, y: -23980, halfWidth: 176, current: 108, leftHazard: "spikes" },
    { x: 540, y: -24720, halfWidth: 168, current: 114, rightHazard: "spikes" },
    { x: 80, y: -25460, halfWidth: 168, current: 118, leftHazard: "spikes", rightHazard: "spikes" },
    { x: -320, y: -26200, halfWidth: 230, current: 42 }, // CP 9 ~0.835
    // Act 10: Final Spin Tornado & Croc Sprint #3 -> Finish!
    { x: -520, y: -26940, halfWidth: 186, current: 104, leftHazard: "spikes" },
    { x: -40, y: -27680, halfWidth: 170, current: 116, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 360, y: -28420, halfWidth: 168, current: 120, rightHazard: "spikes" },
    { x: 180, y: -29160, halfWidth: 225, current: 78 }, // CP 10 ~0.93
    { x: -60, y: -29920, halfWidth: 180, current: 108, leftHazard: "spikes", rightHazard: "spikes" },
    { x: 0, y: -30700, halfWidth: 240, current: 54 },
    { x: 0, y: -31500, halfWidth: 268, current: 30 },
  ],
  checkpointProgress: [0.085, 0.175, 0.27, 0.36, 0.455, 0.55, 0.645, 0.74, 0.835, 0.93],
  bumpers: [
    { progress: 0.04, lateral: 0.28, radius: 34, kind: "barrel" },
    { progress: 0.068, lateral: -0.34, radius: 30, kind: "spike-rock" },
    { progress: 0.132, lateral: 0.36, radius: 32, kind: "spike-rock" },
    { progress: 0.205, lateral: 0.0, radius: 34, kind: "mushroom" },
    { progress: 0.245, lateral: -0.32, radius: 30, kind: "spike-rock" },
    { progress: 0.305, lateral: 0.26, radius: 34, kind: "mushroom" },
    { progress: 0.338, lateral: -0.35, radius: 30, kind: "spike-rock" },
    { progress: 0.42, lateral: 0.34, radius: 32, kind: "spike-rock" },
    { progress: 0.485, lateral: -0.28, radius: 34, kind: "barrel" },
    { progress: 0.52, lateral: 0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.585, lateral: -0.3, radius: 34, kind: "mushroom" },
    { progress: 0.625, lateral: 0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.685, lateral: 0.0, radius: 36, kind: "barrel" },
    { progress: 0.722, lateral: -0.32, radius: 30, kind: "spike-rock" },
    { progress: 0.775, lateral: 0.28, radius: 34, kind: "mushroom" },
    { progress: 0.815, lateral: -0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.87, lateral: 0.28, radius: 34, kind: "barrel" },
    { progress: 0.908, lateral: -0.26, radius: 32, kind: "spike-rock" },
    { progress: 0.952, lateral: 0.22, radius: 34, kind: "mushroom" },
  ],
  whirlpools: [
    { progress: 0.195, lateral: -0.34, radius: 142, spinDir: 1, strength: 215 },
    { progress: 0.215, lateral: 0.34, radius: 142, spinDir: -1, strength: 215 },
    { progress: 0.32, lateral: 0.0, radius: 145, spinDir: 1, strength: 210 },
    { progress: 0.435, lateral: -0.28, radius: 138, spinDir: -1, strength: 215 },
    { progress: 0.605, lateral: 0.26, radius: 142, spinDir: 1, strength: 220 },
    { progress: 0.695, lateral: -0.32, radius: 145, spinDir: -1, strength: 220 },
    { progress: 0.715, lateral: 0.32, radius: 145, spinDir: 1, strength: 220 },
    { progress: 0.885, lateral: 0.0, radius: 144, spinDir: 1, strength: 225 },
  ],
  gates: [
    { progress: 0.056, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.7, phase: 0, lethal: true },
    { progress: 0.232, lateral: 0, barHalfFraction: 0.38, thickness: 19, amplitudeFraction: 0.56, period: 2.3, phase: 0.5, lethal: true },
    { progress: 0.252, lateral: 0, barHalfFraction: 0.38, thickness: 19, amplitudeFraction: 0.56, period: 2.3, phase: Math.PI + 0.5, lethal: true },
    { progress: 0.382, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.3, phase: 0, lethal: true },
    { progress: 0.4, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.3, phase: Math.PI, lethal: true },
    { progress: 0.415, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.1, phase: 1.2, lethal: true },
    { progress: 0.632, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.54, period: 2.2, phase: 0.3, lethal: true },
    { progress: 0.785, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.55, period: 2.1, phase: 0, lethal: true },
    { progress: 0.804, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.55, period: 2.1, phase: Math.PI, lethal: true },
    { progress: 0.944, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.55, period: 2.0, phase: 0.4, lethal: true },
  ],
  windmills: [
    { progress: 0.105, lateral: 0.0, bladeLength: 106, bladeRadius: 16, speed: 1.52 },
    { progress: 0.145, lateral: -0.18, bladeLength: 102, bladeRadius: 15, speed: -1.65 },
    { progress: 0.162, lateral: 0.18, bladeLength: 100, bladeRadius: 15, speed: 1.7 },
    { progress: 0.502, lateral: 0.0, bladeLength: 104, bladeRadius: 16, speed: -1.65 },
    { progress: 0.568, lateral: 0.1, bladeLength: 108, bladeRadius: 16, speed: 1.78 },
    { progress: 0.592, lateral: -0.14, bladeLength: 104, bladeRadius: 15, speed: -1.82 },
    { progress: 0.618, lateral: 0.12, bladeLength: 104, bladeRadius: 15, speed: 1.85 },
    { progress: 0.858, lateral: 0.0, bladeLength: 106, bladeRadius: 16, speed: -1.85 },
    { progress: 0.9, lateral: -0.1, bladeLength: 104, bladeRadius: 15, speed: 1.9 },
  ],
  geysers: [
    { progress: 0.072, lateral: 0.2, radius: 68, period: 3.1, phase: 0.5, lethal: false },
    { progress: 0.292, lateral: -0.25, radius: 70, period: 2.9, phase: 0, lethal: false },
    { progress: 0.312, lateral: 0.25, radius: 70, period: 2.9, phase: 1.45, lethal: false },
    { progress: 0.345, lateral: 0.0, radius: 72, period: 2.8, phase: 0.8, lethal: false },
    { progress: 0.472, lateral: 0.22, radius: 68, period: 2.7, phase: 0.3, lethal: false },
    { progress: 0.532, lateral: -0.22, radius: 68, period: 2.7, phase: 1.7, lethal: false },
    { progress: 0.672, lateral: 0.2, radius: 70, period: 2.7, phase: 0.4, lethal: false },
    { progress: 0.76, lateral: -0.2, radius: 70, period: 2.6, phase: 1.2, lethal: false },
    { progress: 0.916, lateral: 0.0, radius: 72, period: 2.5, phase: 1.0, lethal: false },
  ],
  chilis: [
    { progress: 0.07, lateral: 0.42 },
    { progress: 0.155, lateral: -0.44 },
    { progress: 0.26, lateral: 0.4 },
    { progress: 0.332, lateral: 0.44 },
    { progress: 0.428, lateral: 0.42 },
    { progress: 0.465, lateral: 0.0 },
    { progress: 0.56, lateral: -0.42 },
    { progress: 0.66, lateral: 0.4 },
    { progress: 0.75, lateral: 0.0 },
    { progress: 0.848, lateral: -0.42 },
    { progress: 0.935, lateral: 0.38 },
  ],
  crocZones: [
    { id: "mill-croc-1", startProgress: 0.465, endProgress: 0.545, speed: 270 },
    { id: "mill-croc-2", startProgress: 0.752, endProgress: 0.83, speed: 280 },
    { id: "mill-croc-3", startProgress: 0.862, endProgress: 0.958, speed: 292 },
  ],
};

const CROC_VOLCANO: CourseBlueprint = {
  id: "croc-volcano",
  name: "Địa Ngục Cá Sấu Dung Nham",
  subtitle: "10 chặng cực gắt · Bờ dung nham, Geyser hơi nóng, thác ngược & 4 đợt cá sấu rượt không nghỉ",
  difficultyLabel: "Rất khó",
  lengthLabel: "Cực dài · 10 Checkpoint",
  theme: "volcano",
  nodes: [
    { x: 0, y: 0, halfWidth: 242, current: 42 },
    { x: 260, y: -700, halfWidth: 186, current: 84, leftHazard: "lava" },
    { x: 600, y: -1420, halfWidth: 168, current: 96, leftHazard: "lava", rightHazard: "lava" },
    { x: 260, y: -2160, halfWidth: 162, current: 102, leftHazard: "lava", rightHazard: "lava" },
    { x: -160, y: -2900, halfWidth: 228, current: 40 }, // CP 1 ~0.08
    // Act 2: Croc Ambush #1 through Lava S-Curves
    { x: -600, y: -3640, halfWidth: 182, current: 106, rightHazard: "lava" },
    { x: -440, y: -4380, halfWidth: 162, current: 114, leftHazard: "lava", rightHazard: "lava" },
    { x: 140, y: -5120, halfWidth: 164, current: 116, leftHazard: "lava", rightHazard: "lava" },
    { x: 520, y: -5860, halfWidth: 228, current: 42 }, // CP 2 ~0.165
    // Act 3: Boiling Magma Whirlpools + Steam Geysers
    { x: 240, y: -6600, halfWidth: 205, current: 86, crossCurrent: 54, rightHazard: "lava" },
    { x: -280, y: -7340, halfWidth: 186, current: 94, crossCurrent: -54, leftHazard: "lava" },
    { x: -580, y: -8080, halfWidth: 158, current: 98, leftHazard: "lava", rightHazard: "lava" },
    { x: -160, y: -8820, halfWidth: 228, current: 42 }, // CP 3 ~0.255
    // Act 4: Upstream Magma Climb + Windmill Hell
    { x: 340, y: -9560, halfWidth: 196, current: -62, leftHazard: "lava" },
    { x: 600, y: -10300, halfWidth: 176, current: 92, rightHazard: "lava" },
    { x: 140, y: -11040, halfWidth: 166, current: 100, leftHazard: "lava", rightHazard: "lava" },
    { x: -340, y: -11780, halfWidth: 228, current: 42 }, // CP 4 ~0.345
    // Act 5: Croc Ambush #2 + Pinball Lava Gauntlet
    { x: -620, y: -12520, halfWidth: 182, current: 112, leftHazard: "lava" },
    { x: -160, y: -13260, halfWidth: 162, current: 120, leftHazard: "lava", rightHazard: "lava" },
    { x: 380, y: -14000, halfWidth: 164, current: 122, leftHazard: "lava", rightHazard: "lava" },
    { x: 220, y: -14740, halfWidth: 228, current: 42 }, // CP 5 ~0.435
    // Act 6: Triple Lava Gates + Steam Geyser Storm
    { x: -240, y: -15480, halfWidth: 164, current: 92, leftHazard: "lava", rightHazard: "lava" },
    { x: -560, y: -16220, halfWidth: 158, current: 98, leftHazard: "lava", rightHazard: "lava" },
    { x: -100, y: -16960, halfWidth: 190, current: 96, crossCurrent: 52, rightHazard: "lava" },
    { x: 380, y: -17700, halfWidth: 228, current: 42 }, // CP 6 ~0.525
    // Act 7: Twin Magma Vortex + Double Windmills
    { x: 580, y: -18440, halfWidth: 210, current: 92, leftHazard: "lava" },
    { x: 120, y: -19180, halfWidth: 176, current: 102, rightHazard: "lava" },
    { x: -380, y: -19920, halfWidth: 168, current: 104, leftHazard: "lava", rightHazard: "lava" },
    { x: -200, y: -20660, halfWidth: 228, current: 42 }, // CP 7 ~0.615
    // Act 8: Croc Ambush #3 through Boiling Zig-Zag
    { x: 280, y: -21400, halfWidth: 180, current: 116, leftHazard: "lava" },
    { x: 560, y: -22140, halfWidth: 164, current: 124, leftHazard: "lava", rightHazard: "lava" },
    { x: 60, y: -22880, halfWidth: 162, current: 126, leftHazard: "lava", rightHazard: "lava" },
    { x: -380, y: -23620, halfWidth: 228, current: 42 }, // CP 8 ~0.705
    // Act 9: Upstream Eruption & Razor Gate Canyon
    { x: -560, y: -24360, halfWidth: 192, current: -64, rightHazard: "lava" },
    { x: -80, y: -25100, halfWidth: 160, current: 96, leftHazard: "lava", rightHazard: "lava" },
    { x: 420, y: -25840, halfWidth: 158, current: 104, leftHazard: "lava", rightHazard: "lava" },
    { x: 200, y: -26580, halfWidth: 228, current: 44 }, // CP 9 ~0.8
    // Act 10: Ultimate Croc Finale #4 -> Victory Caldera!
    { x: -300, y: -27320, halfWidth: 176, current: 118, leftHazard: "lava", rightHazard: "lava" },
    { x: -520, y: -28060, halfWidth: 162, current: 126, leftHazard: "lava", rightHazard: "lava" },
    { x: -20, y: -28800, halfWidth: 160, current: 130, leftHazard: "lava", rightHazard: "lava" },
    { x: 440, y: -29540, halfWidth: 162, current: 132, leftHazard: "lava", rightHazard: "lava" },
    { x: 180, y: -30280, halfWidth: 225, current: 86 }, // CP 10 ~0.915
    { x: -160, y: -31020, halfWidth: 164, current: 122, leftHazard: "lava", rightHazard: "lava" },
    { x: 120, y: -31760, halfWidth: 168, current: 126, leftHazard: "lava", rightHazard: "lava" },
    { x: 0, y: -32540, halfWidth: 235, current: 64 },
    { x: 0, y: -33340, halfWidth: 268, current: 32 },
  ],
  checkpointProgress: [0.08, 0.165, 0.255, 0.345, 0.435, 0.525, 0.615, 0.705, 0.8, 0.915],
  bumpers: [
    { progress: 0.036, lateral: -0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.062, lateral: 0.34, radius: 32, kind: "spike-rock" },
    { progress: 0.112, lateral: 0.28, radius: 34, kind: "barrel" },
    { progress: 0.145, lateral: -0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.215, lateral: 0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.288, lateral: -0.26, radius: 34, kind: "mushroom" },
    { progress: 0.328, lateral: 0.34, radius: 32, kind: "spike-rock" },
    { progress: 0.382, lateral: -0.28, radius: 34, kind: "barrel" },
    { progress: 0.415, lateral: 0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.495, lateral: -0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.565, lateral: 0.26, radius: 34, kind: "mushroom" },
    { progress: 0.598, lateral: -0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.652, lateral: 0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.688, lateral: -0.28, radius: 34, kind: "barrel" },
    { progress: 0.755, lateral: 0.32, radius: 32, kind: "spike-rock" },
    { progress: 0.835, lateral: -0.26, radius: 34, kind: "mushroom" },
    { progress: 0.875, lateral: 0.3, radius: 32, kind: "spike-rock" },
    { progress: 0.935, lateral: -0.26, radius: 32, kind: "spike-rock" },
    { progress: 0.954, lateral: 0.26, radius: 32, kind: "spike-rock" },
  ],
  whirlpools: [
    { progress: 0.185, lateral: -0.32, radius: 145, spinDir: 1, strength: 225 },
    { progress: 0.205, lateral: 0.32, radius: 145, spinDir: -1, strength: 225 },
    { progress: 0.398, lateral: 0.0, radius: 148, spinDir: 1, strength: 230 },
    { progress: 0.542, lateral: -0.32, radius: 146, spinDir: -1, strength: 230 },
    { progress: 0.562, lateral: 0.32, radius: 146, spinDir: 1, strength: 230 },
    { progress: 0.672, lateral: 0.0, radius: 148, spinDir: -1, strength: 235 },
    { progress: 0.855, lateral: 0.22, radius: 148, spinDir: 1, strength: 235 },
  ],
  gates: [
    { progress: 0.05, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.3, phase: 0, lethal: true },
    { progress: 0.236, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.2, phase: 0.6, lethal: true },
    { progress: 0.455, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.1, phase: 0, lethal: true },
    { progress: 0.472, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.1, phase: Math.PI, lethal: true },
    { progress: 0.488, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.55, period: 2.0, phase: 1.0, lethal: true },
    { progress: 0.742, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.0, phase: 0, lethal: true },
    { progress: 0.768, lateral: 0, barHalfFraction: 0.42, thickness: 19, amplitudeFraction: 0.54, period: 2.0, phase: Math.PI, lethal: true },
    { progress: 0.888, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.55, period: 1.9, phase: 0.4, lethal: true },
    { progress: 0.944, lateral: 0, barHalfFraction: 0.4, thickness: 19, amplitudeFraction: 0.55, period: 1.9, phase: 1.5, lethal: true },
  ],
  windmills: [
    { progress: 0.3, lateral: 0.0, bladeLength: 108, bladeRadius: 16, speed: 1.82 },
    { progress: 0.322, lateral: -0.14, bladeLength: 104, bladeRadius: 15, speed: -1.88 },
    { progress: 0.578, lateral: 0.0, bladeLength: 108, bladeRadius: 16, speed: 1.9 },
    { progress: 0.596, lateral: 0.14, bladeLength: 104, bladeRadius: 15, speed: -1.94 },
    { progress: 0.785, lateral: 0.0, bladeLength: 106, bladeRadius: 16, speed: 1.92 },
    { progress: 0.848, lateral: 0.0, bladeLength: 108, bladeRadius: 16, speed: -1.96 },
  ],
  geysers: [
    { progress: 0.128, lateral: 0.0, radius: 70, period: 2.8, phase: 0.3, lethal: true },
    { progress: 0.195, lateral: 0.0, radius: 72, period: 2.7, phase: 1.1, lethal: true },
    { progress: 0.224, lateral: -0.22, radius: 68, period: 2.7, phase: 0.0, lethal: true },
    { progress: 0.365, lateral: 0.2, radius: 70, period: 2.6, phase: 0.8, lethal: true },
    { progress: 0.506, lateral: -0.22, radius: 70, period: 2.5, phase: 0.2, lethal: true },
    { progress: 0.516, lateral: 0.22, radius: 70, period: 2.5, phase: 1.45, lethal: true },
    { progress: 0.642, lateral: 0.0, radius: 72, period: 2.5, phase: 0.6, lethal: true },
    { progress: 0.725, lateral: -0.2, radius: 70, period: 2.5, phase: 1.2, lethal: true },
    { progress: 0.818, lateral: 0.2, radius: 72, period: 2.4, phase: 0.4, lethal: true },
    { progress: 0.902, lateral: 0.0, radius: 74, period: 2.3, phase: 1.0, lethal: true },
  ],
  chilis: [
    { progress: 0.07, lateral: 0.4 },
    { progress: 0.095, lateral: 0.0 },
    { progress: 0.175, lateral: -0.42 },
    { progress: 0.265, lateral: 0.42 },
    { progress: 0.355, lateral: 0.0 },
    { progress: 0.445, lateral: -0.42 },
    { progress: 0.535, lateral: 0.42 },
    { progress: 0.625, lateral: 0.0 },
    { progress: 0.715, lateral: -0.42 },
    { progress: 0.81, lateral: 0.0 },
    { progress: 0.922, lateral: 0.4 },
  ],
  crocZones: [
    { id: "volcano-croc-1", startProgress: 0.088, endProgress: 0.16, speed: 278 },
    { id: "volcano-croc-2", startProgress: 0.352, endProgress: 0.43, speed: 288 },
    { id: "volcano-croc-3", startProgress: 0.622, endProgress: 0.70, speed: 295 },
    { id: "volcano-croc-4", startProgress: 0.81, endProgress: 0.96, speed: 306 },
  ],
};

const COMPILED: Record<CourseId, CourseData> = {
  "jungle-rapids": compileCourse(JUNGLE_RAPIDS),
  "mill-gorge": compileCourse(MILL_GORGE),
  "croc-volcano": compileCourse(CROC_VOLCANO),
};

export function getCourse(id: CourseId): CourseData {
  return COMPILED[id] ?? COMPILED["jungle-rapids"];
}

export const ALL_COURSES: readonly CourseData[] = [
  COMPILED["jungle-rapids"],
  COMPILED["mill-gorge"],
  COMPILED["croc-volcano"],
];
