import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import type { View } from "../../../logic/rules";
import type { Kit } from "./props";
import { INTERACTIVE } from "../arena/palette";
import { buildPad } from "./pad";
import { gateLights } from "./gate-lights";

export function buildCrossings(level: Level, kit: Kit, group: T.Group, moving: T.Group[]) {
  const ice = level.decks.some((d) => d.kind === "ice");
  const edge = kit.material({ color: ice ? INTERACTIVE.iceEdge : INTERACTIVE.beamEdge });
  const plank = kit.material({ color: ice ? INTERACTIVE.ice : INTERACTIVE.beam });
  const brass = kit.material({ color: INTERACTIVE.brass });
  const launchers = new Map<string, T.MeshStandardMaterial>();
  for (const d of level.decks) {
    const deck = new T.Group();
    const [w, h, len] = d.size;
    if (d.kind === "lever") {
      const stand = kit.mesh(new T.CylinderGeometry(0.35, 0.46, 0.24, 12), edge);
      stand.position.set(d.at[0], d.at[1] - h / 2, d.at[2]);
      group.add(stand);
      const handle = kit.mesh(new T.SphereGeometry(0.2, 12, 8), kit.material({color: INTERACTIVE.pad}));
      handle.position.y = h / 2 - 0.1;
      deck.add(kit.mesh(new T.CylinderGeometry(0.105, 0.105, h, 12), brass), handle);
      moving.push(deck);
      continue;
    }
    deck.add(kit.mesh(new T.BoxGeometry(...d.size), d.kind === "catch" ? edge : plank));
    if (d.kind === "launch") {
      const paint = kit.material({ color: INTERACTIVE.pad });
      launchers.set(d.id, paint);
      for (const side of [-1, 1]) {
        const arrow = kit.mesh(new T.BoxGeometry(0.24, 0.05, 1.18), paint);
        arrow.rotation.y = (-side * Math.PI) / 4;
        arrow.position.set(side * 0.4, h / 2, 0);
        deck.add(arrow);
      }
    }
    if (d.kind === "balance") {
      for (let i = -5; i <= 5; i++) {
        const strip = kit.mesh(new T.BoxGeometry(w, 0.025, 0.045), edge);
        strip.position.set(0, h / 2, i * 0.86);
        deck.add(strip);
      }
      for (const side of [-1, 1]) {
        const band = kit.mesh(new T.BoxGeometry(0.12, 0.04, len), brass);
        band.position.set(side * (w / 2 - 0.1), h / 2, 0);
        deck.add(band);
      }
      const axle = kit.mesh(new T.CylinderGeometry(0.24, 0.24, w + 0.48, 16), edge);
      axle.rotation.z = Math.PI / 2;
      deck.add(axle);
      moving.push(deck);
    } else {
      deck.position.set(...d.at);
      deck.rotation.x = d.pitch ?? 0;
      group.add(deck);
    }
  }
  const signals = level.stations.map((s) => {
    const pads = [s.near, s.far].map((at) => {
      const pad = buildPad(kit, { at, size: [1.6, 0.1, 1.6], needMass: 0 });
      group.add(pad.group);
      return pad;
    });
    return (view: View) => {
      const latch = view.latches[s.id];
      launchers.get(s.launcher)?.color.set(latch.locked || latch.near ? INTERACTIVE.brass : INTERACTIVE.pad);
      pads[0].setPressed(latch.locked || latch.near);
      pads[1].setPressed(latch.locked || latch.far);
    };
  });
  let dispose = () => {};
  if (level.route) {
    const lights = gateLights(kit, level.route.gates);
    group.add(...lights.meshes);
    signals.push(lights.update);
    dispose = lights.dispose;
  }
  return { update: (view: View) => signals.forEach((update) => update(view)), dispose };
}
