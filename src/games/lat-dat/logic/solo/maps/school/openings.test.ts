import { describe, expect, it } from "vitest";
import { fittings } from "./fittings";
import { advancePanel, blockedByPanel, pickPanel, leafPose, type Panel } from "./panels";
import { point, destinations, roomViews, wings, roomsOf } from "./plan";
import { structures } from "./structures";
import { stalls, washFloor } from "./washrooms";
import { walkSpace, type Position } from "./walk";

const props = fittings();
function setup() {
  return walkSpace(structures(), props);
}
function aim(space: ReturnType<typeof setup>, p: Position, destination: Position) {
  const eye = { ...p, y: p.y + 1.55 };
  const dx = destination.x - eye.x,
    dy = destination.y - eye.y,
    dz = destination.z - eye.z;
  const d = Math.hypot(dx, dy, dz);
  return space.target(eye, { x: dx / d, y: dy / d, z: dz / d }, p);
}
function actuate(s: Panel, p: Position) {
  s.open = !s.open;
  for (let i = 0; i < 24; i++) advancePanel(s, 0.075, p);
}

describe("school doors and hiding places", () => {
  it("provides moving panels for the whole campus", () => {
    const { panels } = setup();
    const count = (style: Panel["style"]) => panels.filter((s) => s.style === style).length;
    expect(count("door")).toBe(wings.flatMap(roomsOf).length + 1);
    expect(count("gate")).toBe(2);
    expect(count("washroom")).toBe(4);
    expect(count("stall")).toBe(stalls.length);
    expect(count("rear")).toBe(1);
    expect(count("pantry")).toBe(1);
    expect(count("cupboard")).toBe(9);
    expect(count("drawer")).toBe(12);
    expect(count("display")).toBe(7);
    expect(panels.filter((s) => s.style === "window" && s.wing === "guard")).toHaveLength(3);
  });
  it("lets the player close and reopen passages from either side and blocks the closed threshold", () => {
    const space = setup();
    for (const s of space.panels.filter((s) =>
      ["door", "rear", "washroom", "gate", "pantry", "stall"].includes(s.style),
    )) {
      const y = s.y - s.height / 2;
      const desc = [s.label, s.x, s.z].join(" ");
      for (const side of [1, -1]) {
        const p = { ...point(s, 0, side * (s.style === "stall" ? 0.5 : 0.8)), y };
        expect(aim(space, p, s), desc).toBe(s);
        const far = { ...point(s, 0, side * 5), y };
        const initially = s.open;
        actuate(s, far);
        expect(s.open).toBe(!initially);
        expect(s.fraction).toBe(Number(s.open));
        expect(aim(space, p, s), desc).toBe(s);
        expect(blockedByPanel([s], s.x, s.z, y, 0.23), desc).toBe(initially);
        actuate(s, far);
        expect(s.open).toBe(initially);
        expect(blockedByPanel([s], s.x, s.z, y, 0.23), desc).toBe(!initially);
      }
    }
  });
  it("walks into all cupboards, closes from inside, opens from inside and walks back out", () => {
    const space = setup();
    for (const cabinet of props.filter((p) => p.kind === "cupboard")) {
      const p = { ...point(cabinet, 0, cabinet.d / 2 + 1.04), y: cabinet.y };
      const start = { ...p };
      const s = aim(space, p, { ...cabinet, y: p.y + 1.05 })!;
      expect(s?.style).toBe("cupboard");
      space.move(p, cabinet.x - p.x, cabinet.z - p.z);
      expect(space.hidingPlace(p)).toBeUndefined();
      Object.assign(p, start);
      actuate(s, p);
      expect(s.fraction).toBe(1);
      space.move(p, cabinet.x - p.x, cabinet.z - p.z);
      expect(space.hidingPlace(p)).toBe(cabinet);
      expect(p.y).toBeCloseTo(cabinet.y + 0.07);
      expect(aim(space, p, { ...point(cabinet, 0, -1), y: s.y })).toBe(s);
      actuate(s, p);
      expect(s.fraction).toBe(0);
      space.move(p, start.x - p.x, start.z - p.z);
      expect(space.hidingPlace(p)).toBe(cabinet);
      actuate(s, p);
      expect(s.fraction).toBe(1);
      space.move(p, start.x - p.x, start.z - p.z);
      expect(space.hidingPlace(p)).toBeUndefined();
      expect(p.x).toBeCloseTo(start.x);
      expect(p.z).toBeCloseTo(start.z);
    }
  });
  it("can close each cubicle with the player inside it", () => {
    const space = setup();
    for (const stall of stalls) {
      const p = { ...point(stall, 0, 0.32), y: washFloor };
      const s = aim(space, p, { ...point(stall, 0, 1), y: 1.23 })!;
      expect(s?.style).toBe("stall");
      actuate(s, p);
      expect(s.fraction).toBe(0);
      const to = point(stall, 0, 1.4);
      space.move(p, to.x - p.x, to.z - p.z);
      expect(Math.hypot(to.x - p.x, to.z - p.z)).toBeGreaterThan(0.5);
      actuate(s, p);
      space.move(p, to.x - p.x, to.z - p.z);
      expect(p.x).toBeCloseTo(to.x);
      expect(p.z).toBeCloseTo(to.z);
    }
  });
  it("keeps the drawers and the sliding display glass separately operable", () => {
    const space = setup();
    for (const s of space.panels.filter((s) => ["display", "drawer"].includes(s.style))) {
      const p = {
        ...point(s, 0, 0.8),
        y: s.y - s.height / 2 - (s.style === "drawer" ? 0.046 : s.label === "tủ mô hình" ? 0.9 : 0.42),
      };
      expect(space.floorAt(p.x, p.z, p.y), s.label + " " + s.x + " " + s.z).toBeCloseTo(p.y);
      expect(aim(space, p, s), s.label + " " + s.x + " " + s.z).toBe(s);
      const closed = leafPose(s, -1);
      actuate(s, p);
      expect(s.fraction).toBe(1);
      const open = leafPose(s, -1);
      if (s.motion === "pull") {
        expect(open.z).toBeGreaterThan(closed.z);
        const out = point(s, 0, 0.31);
        expect(space.floorAt(out.x, out.z, p.y)).toBeNull();
      } else expect(open.x).toBeGreaterThan(closed.x);
      const face = { ...point(s, open.x, open.z), y: s.y };
      expect(aim(space, p, face)).toBe(s);
      actuate(s, p);
      expect(s.fraction).toBe(0);
    }
  });
  it("can aim at the moving door itself, reverses when blocked and cannot reach through walls", () => {
    const space = setup();
    const s = space.panels.find((p) => p.style === "door")!;
    const p = { ...point(s, 0, 0.04), y: s.y - 1.2 };
    actuate(s, p);
    expect(s.open).toBe(true);
    expect(s.fraction).toBe(1);
    const leaf = leafPose(s, 1);
    const pos = point(s, leaf.x, leaf.z);
    expect(aim(space, p, { ...pos, y: s.y })).toBe(s);
    const wall = { ...point(s, 1.3, -0.18), y: p.y };
    expect(aim(space, wall, { ...point(s, leaf.x, leaf.z), y: s.y })).not.toBe(s);
    const far = { ...point(s, 0, 5), y: s.y };
    const dir = point({ ...s, x: 0, z: 0 }, 0, -1);
    expect(pickPanel([s], far, { ...dir, y: 0 })).toBeUndefined();
  });
  it("keeps every destination clear even when an animation pauses on the map", () => {
    const { panels } = setup();
    for (const p of destinations) {
      for (let i = 0; i <= 12; i++) {
        for (const s of panels) s.fraction = i / 12;
        expect(blockedByPanel(panels, p.x, p.z, p.y, 0.23), p.label).toBe(false);
      }
    }
  });
  it("targets the intended interaction at the map shortcuts", () => {
    const space = setup();
    for (const [label, style] of [
      ["Cửa lớp", "door"],
      ["Cửa phòng Tin", "door"],
      ["Tủ gỗ Hội đồng", "cupboard"],
      ["Tủ gỗ Hiệu trưởng", "cupboard"],
      ["Tủ trống kèn", "display"],
      ["Cổng lớn", "gate"],
      ["Cổng học sinh", "gate"],
      ["Kho thức ăn", "pantry"],
      ["Mô hình trường", "display"],
      ["Cửa sổ trắng", "window"],
      ["Cửa sổ xanh", "window"],
    ]) {
      const p = roomViews.find((p) => p.label === label)!;
      const eye = { ...p, y: p.y + 1.55 };
      const dir = {
        x: Math.sin(p.yaw) * Math.cos(p.pitch),
        y: Math.sin(p.pitch),
        z: -Math.cos(p.yaw) * Math.cos(p.pitch),
      };
      expect(space.target(eye, dir, p)?.style, label).toBe(style);
    }
  });
});
