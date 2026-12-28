import { flatDist, FLOOR2_Y, type MuseumSpec, type Point3 } from "../maps/museum";

/** Sample without replacement. Even a two-piece order spans both floors and kinds. */
export function drawOrder(spec: MuseumSpec, goal: number, random: () => number): number[] {
  const pool = [...spec.artworks];
  const take = (candidates: typeof pool) => {
    const chosen = candidates[Math.floor(random() * candidates.length)];
    pool.splice(pool.indexOf(chosen), 1);
    return chosen;
  };
  const first = take(pool);
  const order = [first.id];
  if (goal > 1) {
    order.push(take(pool.filter(a => a.kind !== first.kind && a.viewAt[1] !== first.viewAt[1])).id);
  }
  while (order.length < goal && pool.length) {
    const unused = pool.filter(a => !order.some(id => spec.artworks[id].room === a.room));
    order.push(take(unused.length ? unused : pool).id);
  }
  return order;
}

export type Station = Point3 & { name: string };

export function museumStations(spec: MuseumSpec) {
  return {
    drops: [
      { x: 0, y: 0, z: 0, name: "T1 · Giữa đại sảnh" },
      { x: 4.4, y: FLOOR2_Y, z: -spec.halfD + 3.8, name: "T2 · Ban công Bắc" },
    ],
    power: { x: -spec.wingCenterX, y: 0, z: spec.halfD - 0.35, name: "T1 · Phòng an ninh Tây Nam" },
  };
}

export function withinGrab(p: Point3, bag: Point3) {
  return Math.abs(p.y - bag.y) < 1.65 && flatDist(p, bag) <= 1.85;
}

export function nearStation(p: Point3, station: Station) {
  return Math.abs(p.y - station.y - 0.7) < 1.55 && Math.hypot(p.x - station.x, p.z - station.z) <= 1.9;
}
