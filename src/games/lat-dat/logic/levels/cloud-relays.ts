import type { Block, Machine, PropSpec, RelayGate, Vec } from "./cloud-isle";
import type { State } from "../rules";
import { newLatch } from "./bridge";

export const HOLD_TIME = 0.85;
export const gateId = (section: number) => "wind-lock-" + section;
export function buildRelays(
  ports: [string, Vec, number, number][],
  blocks: Block[],
  machines: Machine[],
  props: PropSpec[],
) {
  return [0, 1, 2, 3].map((section) => {
    const [, [x, y, z], width] = ports[section * 4 + 3];
    const gate: RelayGate = {
      id: gateId(section),
      section,
      blue: [x + 5 + section, y, z + 0.8],
      gold: [x - 5 - section, y, z + (section % 2 ? -2.5 : 0.8)],
      supply: "counterweight-" + section,
    };
    const block = (at: Vec, size: Vec, paint: string) => blocks.push({ tone: "wood", at, size, paint });
    for (const [at, color] of [
      [gate.blue, "#26a7b5"],
      [gate.gold, "#ee9924"],
    ] as const) {
      block([at[0], y + 0.08, at[2]], [2.6, 0.16, 2.6], color);
    }
    // Clear central sight line, two solid wings and one rising portcullis.
    const w = (width - 6) / 2;
    for (const side of [-1, 1]) {
      block(
        [x + side * (3 + w / 2), y + 2.1, z + 4.6],
        [w, 4.2, 0.66],
        ["#386a79", "#9b553b", "#47756d", "#56567b"][section],
      );
      for (const off of [3.16, width / 2 - 0.2]) {
        block([x + side * off, y + 2.4, z + 4.6], [0.4, 4.8, 0.92], "#744334");
        block([x + side * off, y + 4.95, z + 4.6], [0.52, 0.32, 1.04], "#f2b545");
      }
      block([x + side * (3 + w / 2), y + 4.24, z + 4.6], [w, 0.18, 0.79], "#fff0ce");
    }
    machines.push({
      id: gate.id,
      kind: "lock",
      at: [x, y + 2.1, z + 4.6],
      size: [5.94, 4.2, 0.56],
      travel: 4.9,
      section,
    });
    props.push({
      id: gate.supply,
      kind: "box",
      tone: "weight",
      size: [0.8, 0.8, 0.8],
      mass: 18,
      at: [gate.blue[0], y + 0.43, z - 3],
    });
    return gate;
  });
}

export function initRelays(s: State, unlocked = 0) {
  for (const gate of s.level.route!.gates) {
    const reached = s.racers.some((r) => (r.flag < 16 ? r.flag >= gate.section * 4 + 4 : r.flag - 16 > gate.section));
    const locked = reached || !!(unlocked & (1 << gate.section));
    s.latches[gate.id] = { ...newLatch(), locked };
    if (locked) {
      const body = s.bodies.props.find((p) => p.id === gate.id)!.body;
      const p = body.translation();
      p.y += 4.9;
      body.setTranslation(p, true);
      body.setNextKinematicTranslation(p);
    }
  }
}
export function driveRelays(s: State, dt: number) {
  for (const g of s.level.route!.gates) {
    const latch = s.latches[g.id];

    const supply = s.bodies.props.find((p) => p.id === g.supply)!.body;
    const bag = supply.translation();
    const on = (pad: Vec, p: { x: number; y: number; z: number }) =>
      Math.abs(p.x - pad[0]) < 1.26 && Math.abs(p.z - pad[2]) < 1.26 && p.y > pad[1] && p.y < pad[1] + 1.5;
    const pressed = (pad: Vec) =>
      s.racers.some((r) => r.pilot.grounded && on(pad, r.doll.part("pelvis").translation())) ||
      (on(pad, bag) && bag.y < pad[1] + 0.84 && Math.abs(supply.linvel().y) < 0.25);
    // The blue circuit is fed from the hidden island, even if its explorer is still there.
    latch.near = !!(s.secrets & (1 << g.section)) || pressed(g.blue);
    latch.far = pressed(g.gold);
    if (latch.locked) continue;
    latch.held = latch.near && latch.far ? Math.min(HOLD_TIME, latch.held + dt) : 0;
    if (latch.held >= HOLD_TIME) {
      latch.locked = true;
      s.flagRevision++;
    }
    // A stranded weight must never require a second player or a map restart.
    if (
      (Math.abs(bag.z - g.blue[2]) > 11 ||
        Math.abs(bag.x - (g.blue[0] + g.gold[0]) / 2) > 14 + g.section ||
        bag.y < g.blue[1] - 3) &&
      !s.racers.some((r) => r.pilot.grips.L?.body === supply || r.pilot.grips.R?.body === supply)
    ) {
      const home = s.level.props.find((p) => p.id === g.supply)!.at;
      supply.setTranslation({ x: home[0], y: home[1], z: home[2] }, true);
      supply.setLinvel({ x: 0, y: 0, z: 0 }, true);
      supply.setAngvel({ x: 0, y: 0, z: 0 }, true);
      s.reset++;
    }
  }
}
