import * as T from "three";
import { kinds, type ItemKind } from "../../../logic/solo/items";
import type { Arena } from "../../../logic/solo/maps/arena";
import { displayCases } from "./display-cases";
import { CASE_HEIGHT } from "../../../logic/solo/display-case";
import { DISPLAY_HEIGHT } from "../../../logic/solo/spawner";
import type { SoloView } from "../../../logic/solo/snapshot";
import { placeNode } from "../stage";
import { disposeTree } from "../characters/doll/material";
import { INTERACTIVE as a } from "../arena/palette";
import { solidShapes } from "../solid-shapes";
import { weaponMesh } from "./solo-weapons";

function pedestal() {
  const s = solidShapes();
  s.add(new T.CylinderGeometry(0.68, 0.79, 0.13, 8), "#274057", 0, 0.085);
  s.add(new T.CylinderGeometry(0.61, 0.63, 0.055, 8), "#197d89", 0, 0.165);
  s.add(new T.TorusGeometry(0.58, 0.042, 5, 24).rotateX(Math.PI / 2), a.brass, 0, 0.208);
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2;
    s.add(new T.OctahedronGeometry(0.08).scale(1, 2, 1), a.brass, 0.63 * Math.sin(t), 0.27, 0.63 * Math.cos(t));
  }
  return s.mesh();
}

/** Reuse the same geometry on the rack, in a hand, and after a throw. */
export function dropLayer(arena: Arena) {
  const group = new T.Group();
  const models = new Map<ItemKind, T.Mesh>();
  function copy(kind: ItemKind) {
    let model = models.get(kind);
    if (!model) {
      model = weaponMesh(kind);
      models.set(kind, model);
    }
    return model.clone();
  }
  const cases = displayCases(arena);
  group.add(cases.group);
  const base = pedestal();
  const bases = new T.InstancedMesh(base.geometry, base.material, arena.drops.length);
  bases.receiveShadow = true;
  group.add(bases);
  const stands = arena.drops.map(({ at }) => ({
    matrix: new T.Matrix4().makeTranslation(...at),
    index: -1,
    item: null as T.Mesh | null,
  }));
  const nodes = new Map<number, T.Mesh>();
  let round = 0;
  return {
    group,
    update(v: SoloView) {
      cases.update(v);
      for (const [id, m] of nodes) {
        if (round === v.round && v.weapons.some((w) => w.id === id)) continue;
        group.remove(m);
        nodes.delete(id);
      }
      round = v.round;
      let changed = false;
      for (let i = 0; i < stands.length; i++) {
        const slot = stands[i],
          index = v.racks[i];
        if (index !== slot.index) {
          changed = true;
          if (slot.item) group.remove(slot.item);
          slot.index = index;
          slot.item = index >= 0 ? copy(kinds[index]) : null;
          if (slot.item) {
            slot.item.castShadow = false;
            slot.item.position.set(...arena.drops[i].at);
            group.add(slot.item);
          }
        }
        if (slot.item) {
          const locked = v.sealed.includes(i);
          slot.item.position.y =
            arena.drops[i].at[1] + (locked ? CASE_HEIGHT / 2 : DISPLAY_HEIGHT + Math.sin(v.seconds * 2 + i) * 0.055);
          slot.item.rotation.set(locked ? -Math.PI / 2 : -0.36, v.seconds * 0.6 + i, locked ? 0 : 0.38, "YXZ");
        }
      }
      if (changed) {
        bases.count = 0;
        for (const slot of stands) if (slot.item) bases.setMatrixAt(bases.count++, slot.matrix);
        bases.instanceMatrix.needsUpdate = true;
        bases.computeBoundingSphere();
      }
      for (const w of v.weapons) {
        let mesh = nodes.get(w.id);
        if (!mesh) {
          mesh = copy(w.kind);
          nodes.set(w.id, mesh);
          group.add(mesh);
        }
        placeNode(mesh, w.b, 0);
      }
    },
    dispose() {
      group.clear();
      cases.dispose();
      bases.dispose();
      disposeTree(base);
      for (const model of models.values()) disposeTree(model);
      models.clear();
      nodes.clear();
    },
  };
}
