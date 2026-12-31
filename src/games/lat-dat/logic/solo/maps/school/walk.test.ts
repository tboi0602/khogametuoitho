import { describe, expect, it } from "vitest";
import { roomContents } from "./interiors";
import { fittings } from "./fittings";
import {
  destinations,
  doorX,
  entrance,
  sideRun,
  endSteps,
  facade,
  flights,
  gardens,
  frontLawns,
  flagBase,
  flagDeckTop,
  teacherSpot,
  grounds,
  football,
  shelter,
  canteen,
  backWall,
  columns,
  depth,
  dais,
  frontage,
  gate,
  guardhouse,
  main,
  parkingBays,
  point,
  roomsOf,
  services,
  spots,
  stairRails,
  stairs,
  storey,
  wings,
  library,
  rear,
  left,
  roomViews,
  viewpoints,
  windows,
} from "./plan";
import { pantry, lunch, shop } from "./annexes";
import { structures } from "./structures";
import { boysSide, washDoor, restrooms, sides, students, stalls, teachers, urinalRows, washFloor } from "./washrooms";
import { location, walkSpace } from "./walk";

const { floorAt, move } = walkSpace(structures(), fittings());

describe("school walkthrough", () => {
  it("lands on clear floors at every shortcut", () => {
    for (const p of destinations) expect(floorAt(p.x, p.z, p.y), p.label).toBeCloseTo(p.y);
  });
  it("can walk through every door but not the wall or windows", () => {
    for (const w of wings)
      for (const r of roomsOf(w)) {
        const p = { ...point(r, doorX(r), 3.4), y: r.y };
        const target = point(r, doorX(r), 0.98);
        move(p, target.x - p.x, target.z - p.z);
        expect(p.x, r.name).toBeCloseTo(target.x);
        expect(p.z, r.name).toBeCloseTo(target.z);
        expect(location(p)).toContain(r.name);
        for (const x of windows(r, true)) {
          const sill = point(r, x, facade);
          expect(floorAt(sill.x, sill.z, r.y)).toBeNull();
        }
      }
    for (const s of services) {
      const p = { ...point(s, 0, s.depth / 2 + 1), y: 0 };
      const target = point(s, 0, 0.5);
      move(p, target.x - p.x, target.z - p.z);
      expect(p.x, s.title).toBeCloseTo(target.x);
      expect(p.z, s.title).toBeCloseTo(target.z);
    }
  });
  it("keeps the left corridor clear between open doors and benches", () => {
    const p = { ...point(left, -47, 3.41), y: left.base };
    move(p, 0, -94);
    expect(p.z).toBeCloseTo(left.z - 47);
    move(p, 0, 94);
    expect(p.z).toBeCloseTo(left.z + 47);
  });
  it("goes up the right flight first, turns onto the left, then returns to the yard", () => {
    const p = { ...point(main, stairs.center + stairs.lane, 14), y: 0 };
    move(p, 0, main.z + 3.1 - p.z);
    expect(p.y).toBeCloseTo(main.base + stairs.landing);
    move(p, stairs.lane * 2, 0);
    expect(p.x).toBeCloseTo(-stairs.exit);
    move(p, 0, -6.5);
    expect(p.y).toBeCloseTo(main.base + storey);
    move(p, 0, 6.5);
    move(p, -stairs.lane * 2, 0);
    move(p, 0, -17.1);
    expect(p.y).toBeCloseTo(0);
  });
  it("walks straight under the left flight and landing without hitting the stools", () => {
    const view = roomViews.find((p) => p.label === "Cầu thang")!;
    expect(view.yaw).toBeCloseTo(Math.PI);
    expect(view.x).toBeCloseTo(point(main, stairs.center - stairs.lane, 0).x);
    for (const offset of [-0.2, 0, 0.35]) {
      const p = { ...view, x: view.x + offset };
      move(p, 0, 39.62 - view.z);
      expect(p.z).toBeCloseTo(39.62);
      expect(p.y).toBeCloseTo(0);
      move(p, 0, view.z - 39.62);
      expect(p.z).toBeCloseTo(view.z);
      expect(p.y).toBeCloseTo(main.base);
    }
  });
  it("keeps a single open balustrade on the left going up each flight", () => {
    const sloping = stairRails.filter(({ start, end }) => start.y !== end.y);
    expect(sloping).toHaveLength(flights.length);
    for (const flight of flights) {
      const rails = sloping.filter((rail) => rail.start.y === flight.start);
      expect(rails).toHaveLength(1);
      const side = Math.sign(flight.to - flight.from);
      for (const post of rails[0].posts) {
        expect(Math.sign(post.x - flight.x)).toBe(side);
        expect(Math.abs(post.x - stairs.center)).toBeLessThan(0.1);
      }
    }
  });
  it("allows passage along both edges of the stage while keeping the side parapets solid", () => {
    for (const side of [-1, 1]) {
      const edge = (side * entrance.width) / 2;
      const p = { ...point(main, edge - side * 0.32, 6.3), y: main.base };
      move(p, 0, 2.8);
      expect(p.z).toBeCloseTo(point(main, 0, 3.5).z);
      const wall = point(main, edge + side * 0.36, 4.57);
      expect(floorAt(wall.x, wall.z, main.base)).toBeNull();
    }
  });
  it("leaves the space between flights open but keeps the walker inside the handrails", () => {
    const top = roomViews.find((view) => view.label === "Từ vế trên")!;
    const p = { ...top };
    move(p, -2.1, 0);
    expect(p.x).toBeGreaterThan(-stairs.center);
    const lower = flights[0].treads[5];
    const gap = point(main, stairs.center, lower.z);
    const wall = structures().some(
      (part) =>
        Math.abs(part.x - gap.x) < part.w / 2 &&
        Math.abs(part.z - gap.z) < part.d / 2 &&
        part.bottom < main.base + lower.top + 1.2 &&
        part.top > main.base + storey,
    );
    expect(wall).toBe(false);
  });
  it("places the guardhouse on the right facing the gate and joins both parking aisles", () => {
    expect(guardhouse.z).toBeGreaterThan(gate.z + gate.post);
    expect(location(spots.find((p) => p.label === "Bảo vệ")!)).toBe(guardhouse.title);
    const corner = parkingBays.find((p) => p.turn === 0)!;
    expect(corner.z).toBeLessThan(-33.5);
    const p = { x: parkingBays[0].x + 1.1, y: 0, z: -19 };
    move(p, 0, corner.z + 1 - p.z);
    expect(p.z).toBeCloseTo(corner.z + 1);
    move(p, 22, 0);
    expect(p.x).toBeCloseTo(parkingBays[0].x + 23.1);
    expect(location(p)).toBe("Nhà xe");
    move(p, 0, -3);
    expect(p.z).toBeGreaterThan(corner.z - 1);
  });
  it("enters from the pedestrian gate on the right of the closed main gate", () => {
    const p = { ...roomViews.find((s) => s.label === "Cổng học sinh")! };
    const outside = p.x;
    expect(p.z).toBeGreaterThan(gate.z + gate.shared);
    move(p, -10, 0);
    expect(p.x).toBeCloseTo(outside - 10);
    move(p, 10, 0);
    expect(p.x).toBeCloseTo(outside);
    move(p, 0, -gate.path);
    expect(p.z).toBeCloseTo(gate.z);
    move(p, 0, gate.path);
    expect(p.z).toBeCloseTo(gate.z + gate.path);
    move(p, 5, 0);
    expect(p.x).toBeLessThan(gate.x + gate.apron);
    const front = { x: gate.x - 2, z: gate.z, y: 0 };
    move(front, 5, 0);
    expect(front.x).toBeLessThan(gate.x);
  });
  it("aligns the only Đội window with the blue table at the back of the room", () => {
    const [council, room, , classroom] = roomsOf(left);
    expect(room.width).toBeCloseTo(6);
    expect(windows(room, true)).toEqual([]);
    const rearWindows = windows(room, false);
    expect(rearWindows).toHaveLength(1);
    const table = roomContents(room).find((item) => item.kind === "meetingTable")!;
    expect(point(room, rearWindows[0], 0).z).toBeCloseTo(table.z);
    expect(windows(council, true)).toHaveLength(1);
    expect(roomContents(council).find((p) => p.kind === "bench")?.z).toBeCloseTo(
      point(council, windows(council, true)[0], 0).z,
    );
    expect(windows(council, false)).toHaveLength(2);
    for (const front of [true, false]) {
      expect(windows(classroom, front).length).toBeGreaterThan(0);
    }
  });
  it("puts the short computer side against the entrance wall with the long side facing inside", () => {
    const room = roomsOf(left)[1];
    const items = roomContents(room);
    const long = items.find((p) => p.kind === "printer")!;
    const short = items.find((p) => p.kind === "computer")!;
    expect(short.d + long.d).toBeLessThan(long.w);
    const corner = point(long, -long.w / 2, long.d / 2);
    const joint = point(short, -short.w / 2, -short.d / 2);
    expect(joint.x).toBeCloseTo(corner.x);
    expect(joint.z).toBeCloseTo(corner.z);
    const wall = point(room, 0, facade - 0.1);
    expect(wall.x - joint.x).toBeCloseTo(0.055);
    expect(point(short, -short.w / 2, short.d / 2).x).toBeCloseTo(joint.x);
    expect(short.z).toBeLessThan(long.z);
  });
  it("keeps the entry and the inside corner of the L clear in the Đội room", () => {
    const room = roomsOf(left)[1];
    const items = roomContents(room);
    const speaker = items.find((p) => p.kind === "speaker")!;
    expect(speaker.h).toBeCloseTo(1.5);
    expect(speaker.z).toBeGreaterThan(point(room, doorX(room), 0).z);
    for (const kind of ["speaker", "printer", "computer"]) {
      const item = items.find((p) => p.kind === kind)!;
      expect(floorAt(item.x, item.z, room.y)).toBeNull();
    }
    const p = { ...point(room, doorX(room), 3.4), y: room.y };
    move(p, -2.75, 0);
    move(p, -0.36, 0);
    move(p, 0, -1.1);
    expect(p.z).toBeCloseTo(room.z - doorX(room) - 1.1);
    move(p, 0, -1);
    expect(p.z).toBeGreaterThan(room.z - 1);
    move(p, 0, room.z + 2.26 - p.z);
    expect(p.z).toBeCloseTo(room.z + 2.26);
    move(p, room.x - 3.95 - p.x, 0);
    expect(p.x).toBeCloseTo(room.x - 3.95);
  });
  it("leaves the axis of the gate and both passages to the sand clear", () => {
    const p = { x: 34, y: 0, z: gate.z };
    const edge = left.x + depth / 2 + 1.54;
    move(p, edge - p.x, 0);
    expect(p.x).toBeCloseTo(edge);
    for (const z of [left.z - left.span / 2 - 0.76, 25]) {
      const a = { x: -18, y: 0, z };
      move(a, -25, 0);
      expect(a.x).toBeCloseTo(-43);
    }
  });
  it("walks directly from the main entrance to the back yard", () => {
    const p = { x: -stairs.exit, y: 0, z: 16 };
    move(p, 0, 23.62);
    expect(p.z).toBeCloseTo(39.62);
    expect(p.y).toBeCloseTo(0);
    move(p, 0, -23.62);
    expect(p.z).toBeCloseTo(16);
  });
  it("climbs four steps on both sides of the flag deck, avoiding the plinth and planting beds", () => {
    const f = flagBase;
    expect(f.steps).toBe(4);
    expect(flagDeckTop).toBeGreaterThanOrEqual(1.08);
    expect(f.z).toBeGreaterThan(-12);
    expect(f.z).toBeLessThan(1);
    for (const s of [-1, 1]) {
      const p = { x: f.x, z: f.z + s * (f.d / 2 + 0.51), y: 0 };
      for (let i = 1; i <= f.steps; i++) {
        const z = f.z + s * (f.d / 2 - (i - 0.73) * f.inset);
        move(p, 0, z - p.z);
        expect(p.y).toBeCloseTo(i * f.rise);
      }
      move(p, 0, -s * 2);
      expect((p.z - f.z) * s).toBeCloseTo(0.51, 1);
      expect(location(p)).toContain("Bệ");
      const side = { x: f.x + 1.45, y: 0, z: f.z + 3 * s };
      move(side, 0, -s * 3);
      expect(Math.abs(side.z - f.z)).toBeGreaterThan(1.8);
    }
  });
  it("enters the computer lab on the level with a clear cross aisle before the first desks", () => {
    const lab = roomsOf(main)[2];
    const entry = point(lab, doorX(lab), 3.41);
    const p = { ...entry, y: lab.y };
    const edge = -lab.width / 2 + 0.1 + dais.depth + dais.tread;
    expect(doorX(lab) - 0.78).toBeGreaterThan(edge);
    const machines = roomContents(lab).filter((f) => f.kind === "station");
    expect(machines).toHaveLength(44);
    const nearest = Math.min(...machines.map((f) => lab.x - f.x - f.w / 2));
    expect(nearest - edge).toBeGreaterThan(2);
    expect(doorX(lab) + 0.78).toBeLessThan(nearest);
    for (const z of [1.23, -5.5, -1.85]) {
      const to = point(lab, doorX(lab), z);
      move(p, 0, to.z - p.z);
      expect(p.z).toBeCloseTo(to.z);
      expect(p.y).toBeCloseTo(lab.y);
    }
    const board = point(lab, -lab.width / 2 + 1.2, -1.85);
    move(p, board.x - p.x, 0);
    expect(p.x).toBeCloseTo(board.x);
    expect(p.y).toBeCloseTo(lab.y + dais.height);
    move(p, lab.x - p.x, 0);
    expect(p.x).toBeCloseTo(lab.x);
    expect(p.y).toBeCloseTo(lab.y);
  });
  it("connects both bays of the computer lab along the wider central aisle", () => {
    const rooms = roomsOf(main);
    expect(rooms.filter((r) => r.floor === 1)).toHaveLength(4);
    expect(rooms.filter((r) => r.floor === 0).map((r) => r.purpose)).toEqual(["biology", "chemistry", "computing"]);
    const lab = rooms[2];
    const p = { ...point(lab, -9, -1.32), y: lab.y };
    move(p, -18, 0);
    expect(p.x).toBeCloseTo(lab.x - 9);
    const machines = roomContents(lab).filter((p) => p.kind === "station");
    expect(new Set(machines.map((m) => m.z)).size).toBe(4);
    expect(roomContents(lab).filter((p) => p.kind === "master")).toHaveLength(1);
  });
  it("leaves all three passages between the rows of computers open", () => {
    const lab = roomsOf(main)[2];
    for (const z of [-4.115, -1.88, 0.36]) {
      const p = { ...point(lab, -9, z), y: lab.y };
      move(p, -17.25, 0);
      expect(p.x).toBeCloseTo(lab.x - 8.25);
    }
  });
  it("keeps the council steps accessible beside the teacher, her bicycle and reading garden", () => {
    const [council, union, equipment] = roomsOf(left);
    const props = fittings();
    const bike = props.find((p) => p.kind === "vintageBike")!;
    expect(bike.z).toBeGreaterThan(teacherSpot.z);
    for (const p of [teacherSpot, bike, ...props.filter((t) => t.kind === "readingTable" || t.kind === "palm")]) {
      expect(floorAt(p.x, p.z, 0)).toBeNull();
    }
    for (const room of [council, union, equipment]) {
      const p = { ...point(room, doorX(room), 6.42), y: 0 };
      move(p, -5.4, 0);
      expect(location(p)).toContain(room.name);
    }
    expect(roomContents(equipment).filter((p) => p.kind === "sportsRack")).toHaveLength(3);
    expect(roomContents(equipment).some((p) => p.kind === "gymKit")).toBe(true);
  });
  it("widens the original corner lawn towards the east wall without adding a strip on the gate path", () => {
    const corner = gardens.find((g) => g.x > 0 && g.z > -50)!;
    const opposite = gardens.find((g) => g.x < 0 && g.z === corner.z)!;
    expect(corner.x - corner.w / 2).toBeCloseTo(-opposite.x - opposite.w / 2);
    expect(corner.d).toEqual(opposite.d);
    expect(grounds.east - corner.x - corner.w / 2).toBeLessThan(2);
    expect(gardens.filter((g) => g.x < 0)).toHaveLength(2);
    expect(opposite.w).toBeLessThan(corner.w);
    const props = fittings();
    expect(props.filter((p) => p.kind === "garden")).toHaveLength(6);
    expect(props.filter((p) => p.kind === "sprinkler")).toHaveLength(6);
    const p = { x: 25, z: gate.z, y: 0 };
    move(p, 0, -36.76 - p.z);
    expect(p.y).toBe(0);
    move(p, 0, corner.z - p.z);
    expect(p.z).toBeCloseTo(corner.z);
    expect(p.y).toBeGreaterThan(0.2);
    move(p, 0, gate.z - p.z);
    expect(p.y).toBe(0);
    expect(props.filter((p) => p.kind === "shrub" && p.x > 34).length).toBeGreaterThan(10);
  });
  it("aligns the library and gate lawns with a clear paved walk between them", () => {
    const [libraryPlot, gatePlot] = gardens.filter((g) => g.x > 0).sort((a, b) => a.z - b.z);
    expect(libraryPlot.x).toBeCloseTo(gatePlot.x);
    expect(libraryPlot.w).toBeCloseTo(gatePlot.w);
    expect(libraryPlot.d).toBeCloseTo(gatePlot.d);
    expect(gatePlot.z - libraryPlot.z - libraryPlot.d).toBeCloseTo(2.8);
    const p = { x: 0, z: (libraryPlot.z + gatePlot.z) / 2, y: 0 };
    const end = libraryPlot.x + libraryPlot.w / 2;
    move(p, end, 0);
    expect(p.x).toBeCloseTo(end);
    expect(p.y).toBe(0);
    const sprinkler = fittings().find((item) => item.kind === "sprinkler" && item.z === libraryPlot.z && item.x > 0);
    expect(sprinkler?.x).toBeCloseTo(libraryPlot.x);
  });
  it("places specialist rooms at both ends of the left wing", () => {
    const wing = roomsOf(left);
    expect(wing.map((r) => r.purpose)).toEqual([
      "council",
      "union",
      "equipment",
      "class",
      "class",
      "class",
      "class",
      "class",
      "music",
    ]);
    const union = roomContents(wing[1]);
    const council = roomContents(wing[0]);
    expect(wing[0].width).toBeGreaterThan(7.05);
    expect(council.find((p) => p.kind === "conference")?.turn).toBe(2);
    expect(council.some((p) => p.kind === "cupboard")).toBe(true);
    expect(union.filter((p) => p.kind === "chair")).toHaveLength(5);
    for (const cabinet of union.filter((p) => p.kind === "trophies" || p.kind === "drums")) {
      expect(cabinet.z).toBeLessThan(wing[1].z);
      expect(cabinet.turn).toBe(0);
    }
    expect(union.map((p) => p.kind)).toEqual(expect.arrayContaining(["trophies", "drums", "computer", "meetingTable"]));
    expect(roomContents(wing[8]).filter((p) => p.kind === "student")).toHaveLength(16);
    expect(roomContents(wing[8]).some((p) => p.kind === "keyboard")).toBe(true);
    for (const r of wing.filter((r) => r.purpose === "class")) {
      const desks = roomContents(r).filter((p) => p.kind === "student");
      expect(new Set(desks.map((d) => d.x)).size).toBe(2);
    }
  });
  it("preserves the left-to-right order in each photo", () => {
    const [football, volleyball, parking, hall] = viewpoints.map((i) => spots[i]);
    function horizontal(view: typeof hall, p: { x: number; z: number }) {
      const dx = p.x - view.x,
        dz = p.z - view.z,
        s = Math.sin(view.yaw),
        c = Math.cos(view.yaw);
      const forward = dx * s - dz * c;
      expect(forward).toBeGreaterThan(0);
      return (dx * c + dz * s) / forward;
    }
    expect(horizontal(football, main)).toBeLessThan(horizontal(football, students));
    expect(horizontal(volleyball, rear)).toBeLessThan(horizontal(volleyball, left));
    expect(horizontal(hall, rear)).toBeLessThan(horizontal(hall, library));
    expect(horizontal(hall, left)).toBeLessThan(horizontal(hall, spots[6]));
    expect(Math.abs(horizontal(parking, { x: parkingBays[0].x, z: parking.z }))).toBeLessThan(0.01);
  });
  it("walks into both student and staff sections with separate entrances", () => {
    for (const s of restrooms)
      for (const side of sides) {
        const door = washDoor(s, side);
        const p = { ...point(door, 0, 1.65), y: 0 };
        const to = point(door, 0, -1.49);
        move(p, to.x - p.x, to.z - p.z);
        expect(p).toEqual({ x: expect.closeTo(to.x), z: expect.closeTo(to.z), y: expect.closeTo(washFloor) });
        expect(location(p)).toContain(side === boysSide ? "Nam" : "Nữ");
        const wall = point(s, 0, 0.31);
        expect(floorAt(wall.x, wall.z, washFloor)).toBeNull();
      }
    const sink = point(students, 0, students.depth / 2 + 0.45);
    expect(floorAt(sink.x, sink.z, washFloor)).toBeNull();
  });
  it("turns left after the boys' entrance to reach both stalls facing the front taps", () => {
    expect(students.z + students.depth / 2).toBeGreaterThan(main.z - backWall(roomsOf(main)[0]));
    const door = washDoor(students, boysSide);
    for (const stall of stalls.slice(0, 2)) {
      expect(stall.turn).toBe(students.turn);
      expect(stall.z).toBeGreaterThan(door.z);
      const p = { ...point(door, 0, 1.45), y: 0 };
      move(p, stall.x - p.x, 0);
      expect(p.x).toBeCloseTo(stall.x);
      move(p, 0, stall.z - 0.32 - p.z);
      expect(p.z).toBeCloseTo(stall.z - 0.32);
    }
  });
  it("can enter the stalls through the open side; fixtures and partitions stop the player", () => {
    for (const s of stalls) {
      const p = { ...point(s, 0, 1.4), y: washFloor };
      const inside = point(s, 0, 0.32);
      move(p, inside.x - p.x, inside.z - p.z);
      expect(p.x).toBeCloseTo(inside.x);
      expect(p.z).toBeCloseTo(inside.z);
      for (const [x, z] of [
        [0.67, 0],
        [0, -0.44],
      ]) {
        const obstacle = point(s, x, z);
        expect(floorAt(obstacle.x, obstacle.z, p.y)).toBeNull();
      }
    }
  });
  it("leaves a continuous central avenue between four plots and a path behind the hall", () => {
    expect(gardens).toHaveLength(4);
    const p = { x: 1.25, y: 0, z: 16 };
    move(p, 0, -16);
    expect(p.z).toBeCloseTo(0);
    move(p, 3.35, 0);
    move(p, 0, -26);
    expect(p.z).toBeCloseTo(-26);
    move(p, -4.6, 0);
    expect(p.x).toBeCloseTo(0);
    move(p, 0, -49);
    expect(p.z).toBeCloseTo(-75);
    const path = { x: -26, y: 0, z: 39.62 };
    move(path, 55, 0);
    expect(path.x).toBeCloseTo(29);
  });
  it("climbs the two sides of the main porch and the exposed end of the head office", () => {
    for (const side of [-1, 1]) {
      const p = { x: side * (entrance.width / 2 + sideRun + 0.46), z: frontLawns[0].z, y: 0.113 };
      move(p, -side * (sideRun + 1.05), 0);
      expect(p.y).toBeCloseTo(main.base);
      move(p, side * (sideRun + 1.05), 0);
      expect(p.y).toBeLessThan(0.19);
    }
    const p = { ...point(rear, -rear.span / 2 - 1.2, endSteps.z), y: 0 };
    move(p, 2.6, 0);
    expect(p.y).toBeCloseTo(rear.base);
    move(p, -2.6, 0);
    expect(p.y).toBe(0);
  });
  it("keeps the canteen frontage clear of the banana grove and behind the goal", () => {
    const side = canteen.z - canteen.width / 2;
    expect(side).toBeGreaterThan(football.z + 24);
    for (const p of fittings()) {
      if (p.x <= canteen.x + canteen.depth / 2 || p.x > canteen.x + 17) continue;
      const edge = canteen.z + canteen.width / 2;
      if (p.kind === "meadow") expect(p.z - p.d / 2).toBeGreaterThan(edge);
      if (p.kind === "banana") expect(p.z - p.h * 0.58).toBeGreaterThan(edge);
      if (p.kind === "shrub") expect(p.z - 1.3).toBeGreaterThan(edge);
    }
  });
  it("leaves a walking route from the field past the banana grove into the canteen", () => {
    const p = { x: canteen.x + canteen.depth / 2 + 1.5, z: canteen.z - 8.5, y: 0 };
    move(p, 0, 8.5);
    expect(p.z).toBeCloseTo(canteen.z);
    move(p, -2.5, 0);
    expect(p.x).toBeCloseTo(canteen.x + canteen.depth / 2 - 1);
    expect(p.y).toBeCloseTo(canteen.base);
  });
  it("positions the council frontage opposite the main building, beyond the washroom footprint", () => {
    expect(left.x + depth / 2).toBeGreaterThan(-main.span / 2);
    expect(left.x + backWall(roomsOf(left)[0])).toBeGreaterThan(students.x + students.width / 2);
    expect(left.z + left.span / 2).toBeLessThan(frontLawns[0].z - frontLawns[0].d / 2);
  });
  it("keeps the six grass plots free of trees and places the main pair beside the stage", () => {
    const trees = fittings().filter((p) => p.kind === "tree");
    expect(frontLawns).toHaveLength(2);
    for (const a of [...frontLawns, ...gardens]) {
      expect(trees.some((t) => Math.abs(t.x - a.x) < (a.w + t.w) / 2 && Math.abs(t.z - a.z) < (a.d + t.d) / 2)).toBe(
        false,
      );
    }
    expect(frontLawns[0].x).toBe(-frontLawns[1].x);
    expect(main.z - rear.z - depth).toBeCloseTo(113.4);
    // Keep a wide promenade between Dãy trái's flower strip and the west lawns, and bring north lawns closer to Dãy cuối.
    const westNorthLawn = gardens[0];
    expect(westNorthLawn.x - westNorthLawn.w / 2 - (left.x + depth / 2 + 0.92)).toBeGreaterThan(6.0);
    expect(westNorthLawn.z - westNorthLawn.d / 2 - (rear.z + depth / 2)).toBeLessThan(7.0);
  });
  it("walks over the undulating lawns and keeps the rear corner flower pots on the paving", () => {
    const pots = fittings().filter((f) => f.kind === "bougainvillea");
    expect(pots).toHaveLength(4);
    for (const a of gardens) {
      const p = { x: a.x - a.w / 2 - 0.28, z: a.z - a.d * 0.19, y: 0 };
      const heights = [];
      for (let i = 0; i < 75; i++) {
        move(p, a.w / 75, 0);
        heights.push(p.y);
      }
      expect(p.x).toBeCloseTo(a.x + a.w / 2 - 0.28);
      expect(heights[20]).toBeGreaterThan(heights[36] + 0.26);
      expect(heights[52]).toBeGreaterThan(heights[36] + 0.26);
      // The widened plot ends in a hedge. Turn back to the central path.
      move(p, -a.w, 0);
      expect(p.x).toBeCloseTo(a.x - a.w / 2 - 0.28);
      expect(p.y).toBe(0);
      const beside = pots.filter(
        (t) => Math.abs(t.x - a.x) < a.w / 2 && t.z < a.z - a.d / 2 && t.z > a.z - a.d / 2 - 1,
      );
      expect(beside).toHaveLength(a.z === gardens[0].z ? 2 : 0);
      for (const pot of beside) {
        expect(pot.z + pot.d / 2).toBeLessThan(a.z - a.d / 2);
        expect(floorAt(pot.x, pot.z, 0)).toBeNull();
      }
    }
  });
  it("supports every end column and keeps the rear rooms and walls flush", () => {
    for (const w of wings) {
      expect(new Set(roomsOf(w).map(backWall)).size).toBe(1);
      for (const x of columns(w)) expect(Math.abs(x) + 0.26).toBeLessThanOrEqual(w.span / 2);
    }
    const rooms = roomsOf(rear);
    expect(rooms.map((r) => r.name)).toEqual(["Hiệu trưởng", "Phó hiệu trưởng", "Văn phòng", "Thư viện"]);
    for (let i = 1; i < rooms.length; i++)
      expect(rooms[i].x - rooms[i - 1].x).toBeCloseTo((rooms[i].width + rooms[i - 1].width) / 2);
    for (const w of [rear, left])
      for (const a of frontage(w)) {
        const start = { ...point(w, a.x, 6), y: 0 },
          end = point(w, a.x, 3.5);
        move(start, end.x - start.x, end.z - start.z);
        if (a.access) expect(start.y).toBeCloseTo(w.base);
        else expect(start.y).toBeLessThan(0.05);
      }
  });
  it("keeps the doorway and first row clear of each classroom dais", () => {
    for (const r of wings.flatMap(roomsOf).filter((r) => r.purpose === "class")) {
      expect(doorX(r) + 0.78).toBeLessThan(r.width / 2 - dais.depth - dais.tread);
      const furniture = roomContents(r);
      const edge = point(r, r.width / 2 - dais.depth, 0);
      const first = Math.min(
        ...furniture
          .filter((p) => p.kind === "student")
          .map((p) => Math.abs(r.turn === 1 ? p.z - edge.z : p.x - edge.x) - p.w / 2),
      );
      expect(first).toBeGreaterThan(2);
      for (const kind of ["teacher", "chair"])
        expect(furniture.find((p) => p.kind === kind)?.y).toBeCloseTo(r.y + dais.height);
    }
  });
  it("aligns the head offices with their left entrances and separates books, model and reading seats", () => {
    const [head, deputy, , library] = roomsOf(rear);
    for (const r of [head, deputy, library]) {
      expect(doorX(r)).toBeLessThan(-r.width / 4);
      const items = roomContents(r);
      if (r.purpose === "office") {
        const desk = items.find((p) => p.kind === "teacher")!;
        expect(desk.x).toBeCloseTo(point(r, doorX(r), 0).x);
        expect(desk.turn).toBe(1);
        expect(items.find((p) => p.kind === "tea")?.x).toBeCloseTo(r.x);
      } else {
        expect(items.find((p) => p.kind === "model")!.x).toBeGreaterThan(r.x);
        expect(items.find((p) => p.kind === "conference")!.x).toBeLessThan(r.x);
        expect(new Set(items.filter((p) => p.kind === "bookcase").map((p) => p.turn)).size).toBe(4);
      }
    }
  });
  it("walks over a crowned lawn flush with each edge of the main wing", () => {
    for (const a of frontLawns) {
      expect(Math.abs(a.x) + a.w / 2).toBeCloseTo(main.span / 2);
      expect(a.z + a.d / 2).toBeCloseTo(main.z - depth / 2);
      expect(Math.abs(a.x) - a.w / 2).toBeCloseTo(entrance.width / 2 + sideRun);
      expect(a.z - a.d / 2).toBeCloseTo(main.z - depth / 2 - entrance.projection);
      const p = { x: a.x + 0.55, z: a.z - a.d / 2 - 0.56, y: 0 };
      const start = p.z;
      move(p, 0, a.z - start);
      expect(p.z).toBeCloseTo(a.z);
      expect(p.y).toBeGreaterThan(0.27);
      expect(floorAt(a.x, a.z, p.y)).toBeNull();
      move(p, 0, start - a.z);
      expect(p.y).toBe(0);
    }
  });
  it("leaves only two large trees on the sports grounds, clear of parking along both walls", () => {
    const trees = fittings().filter(
      (p) => p.kind === "tree" && p.x > grounds.west && p.x < left.x - 7 && p.z > grounds.north,
    );
    expect(trees).toHaveLength(2);
    for (const t of trees) expect(t.h).toBeGreaterThan(14);
    for (const bay of parkingBays) {
      const gap = bay.turn ? bay.x - grounds.west : bay.z - grounds.north;
      expect(gap).toBeGreaterThan(3.1);
      expect(gap).toBeLessThan(3.5);
      expect(bay.z + 7).toBeLessThan(canteen.z - canteen.width / 2);
    }
    for (const side of [-1, 1]) {
      const p = { x: football.x, y: 0, z: football.z + side * 18 };
      move(p, 0, side * 4);
      expect(Math.abs(p.z - football.z)).toBeGreaterThan(19.5);
      expect(Math.abs(p.z - football.z)).toBeLessThan(20.85);
      move(p, 4, 0);
      expect(p.x - football.x).toBeLessThan(2);
    }
  });
  it("places the covered shelter right beside Phòng Âm nhạc with a wide passage to Hiệu trưởng and aligns rear wing start with Dãy trái flower strip", () => {
    expect(Math.abs(shelter.x - left.x)).toBeLessThan(1.5);
    expect(left.z - left.span / 2 - (shelter.z + 3.63)).toBeGreaterThanOrEqual(0.1);
    expect(shelter.z - 3.63 - (rear.z + depth / 2)).toBeGreaterThan(3.0);
    // West end of Dãy cuối (Hiệu trưởng) starts flush with Dãy trái's front flower strip (~x = -18.5), not overhanging the shelter!
    expect(rear.x - rear.span / 2).toBeGreaterThanOrEqual(left.x + depth / 2 + 0.5);
    expect(rear.x - rear.span / 2).toBeLessThanOrEqual(left.x + depth / 2 + 1.5);
    expect(Math.abs(teachers.z - rear.z)).toBeLessThan(3);
    for (const row of urinalRows) {
      for (const [i, a] of row.slice(0, -1).entries()) {
        const b = row[i + 1];
        const obstacle = point(a, Math.hypot(a.x - b.x, a.z - b.z) / 2, 0.425);
        expect(floorAt(obstacle.x, obstacle.z, washFloor)).toBeNull();
      }
    }
  });
  it("puts the new row on the inside of the boys' entrance wall and leaves a clear aisle", () => {
    const door = washDoor(students, boysSide);
    const row = urinalRows.flat().filter((p) => p.x > door.x - 0.5);
    expect(row).toHaveLength(7);
    const p = { ...point(door, 0, 1.4), y: 0 };
    move(p, -2.95, 0);
    for (const bowl of row.slice().reverse()) {
      expect(bowl.turn).toBe(3);
      expect(bowl.z).toBeLessThan(door.z - 1.2);
      move(p, 0, bowl.z - p.z);
      expect(p.z).toBeCloseTo(bowl.z);
      expect(p.y).toBeCloseTo(washFloor);
      expect(floorAt(bowl.x, bowl.z, washFloor)).toBeNull();
    }
  });
  it("reaches the pantry from the canteen entrance with a clear aisle beside the seats", () => {
    const p = { ...point(canteen, 0, canteen.depth / 2 + 1), y: 0 };
    expect(canteen.turn).toBe(1);
    for (const counter of shop) {
      const { x, z } = point(canteen, counter.x, counter.z);
      expect(floorAt(x, z, canteen.base)).toBeNull();
    }
    function walkTo(x: number, z: number) {
      const to = point(canteen, x, z);
      move(p, to.x - p.x, to.z - p.z);
      expect(p.x).toBeCloseTo(to.x);
      expect(p.z).toBeCloseTo(to.z);
      expect(p.y).toBeCloseTo(canteen.base);
    }
    walkTo(-1.26, 2.6);
    walkTo(-1.26, 0.55);
    walkTo(pantry.door, 0.55);
    walkTo(pantry.door, pantry.z + 1.46);
    walkTo(pantry.door, 0.45);
    walkTo(-4.32, 0.45);
    walkTo(-4.32, -3.68);
    walkTo(-1.15, -3.68);
    walkTo(-4.32, -3.68);
    walkTo(-4.32, 0.55);
    walkTo(-1.26, 0.55);
    walkTo(-1.26, lunch.z + 2.27);
    walkTo(canteen.width / 2 - 0.4, lunch.z + 2.27);
    move(p, 0, -1.42);
    expect(p.z).toBeLessThan(canteen.z - canteen.width / 2);
    expect(p.y).toBeCloseTo(0);
  });
  it("keeps the 2nd-floor balcony parapet, portico roof slab, and blue front wall solid", () => {
    const canopyTop = main.base + 3.595;
    const roofCenter = point(main, 0, depth / 2 + entrance.projection / 2);
    expect(floorAt(roofCenter.x, roofCenter.z, canopyTop)).toBeCloseTo(canopyTop, 2);

    const balconyWall = point(main, 1.5, 4.57);
    expect(floorAt(balconyWall.x, balconyWall.z, main.base + storey)).toBeNull();

    // Walking forward on the portico roof stops cleanly at the blue front parapet wall instead of passing through.
    const onRoof = { x: roofCenter.x, y: canopyTop, z: roofCenter.z };
    const blueWallZ = point(main, 0, depth / 2 + entrance.projection).z;
    move(onRoof, 0, blueWallZ - onRoof.z - 2);
    expect(onRoof.z).toBeGreaterThan(blueWallZ);
    expect(onRoof.y).toBeCloseTo(canopyTop, 2);
  });
});
