import * as T from "three";
import type { Look } from "../../logic/look";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { buildDoll, type DollModel } from "../rendering/characters/doll/body";
import type { DollMesh } from "../rendering/characters/doll/doll-mesh";

export type PreviewPlayer = { id: string; name: string; seat: number; look: Look; self: boolean };

function idle(doll: DollModel, seat: number, time: number) {
  const phase = time * (2.3 + seat * 0.12) + seat * 2.1;
  const sway = Math.sin(phase);
  const parts = doll.parts;
  parts[PART_INDEX.pelvis].rotation.z = 0.042 * sway;
  parts[PART_INDEX.chest].rotation.z = 0.085 * sway;
  parts[PART_INDEX.head].rotation.set(0.04 * Math.cos(2 * phase), 0.1 * Math.sin(phase * 0.5), 0.065 * Math.sin(phase - 0.7));
  for (const side of ["L", "R"] as const) {
    const sign = side === "L" ? 1 : -1;
    const swing = sign * Math.sin(phase - 0.45);
    parts[PART_INDEX[`upperArm${side}`]].rotation.set(0.08 * swing + 0.05, 0, sign * 0.28 + 0.04 * sway);
    parts[PART_INDEX[`lowerArm${side}`]].rotation.set(0.08 * swing - 0.24, 0, sign * 0.06 + 0.04 * Math.sin(phase - 0.8));
  }
}

export function createLineup(scene: T.Scene, mesh: DollMesh) {
  const dolls = new Map<string, { model: DollModel; key: string; seat: number }>();
  let self: DollModel | undefined;
  function sync(players: PreviewPlayer[]) {
    self = undefined;
    for (const [id, {model}] of dolls) {
      if (players.some(p => p.id === id)) continue;
      scene.remove(model.root);
      model.dispose();
      dolls.delete(id);
    }
    players.forEach((p, i) => {
      const key = JSON.stringify(p.look);
      let entry = dolls.get(p.id);
      if (!entry) {
        entry = { model: buildDoll(p.look, mesh), key, seat: p.seat };
        dolls.set(p.id, entry);
        scene.add(entry.model.root);
        entry.model.root.rotation.y = -0.15;
      } else if (entry.key !== key) {
        entry.model.setLook(p.look);
        entry.key = key;
      }
      entry.model.root.position.x = (i - (players.length - 1) / 2) * 1.34;
      if (p.self) self = entry.model;
    });
  }
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let previousWidth = 0;
  let count = 0;
  return {
    sync,
    rotate(delta: number) { if (self) self.root.rotation.y += delta; },
    reset() { if (self) self.root.rotation.y = 0; },
    draw(renderer: T.WebGLRenderer, canvas: HTMLCanvasElement, now: number, dt: number) {
      for (const {model, seat} of dolls.values()) {
        if (!motion.matches) idle(model, seat, now / 1000);
        model.update(dt);
      }
      const aspect = canvas.clientWidth / canvas.clientHeight;
      if (!Number.isFinite(aspect) || !aspect) return;
      const width = Math.max(2.88 * aspect, dolls.size * 1.34);
      const height = width / aspect;
      if (width !== previousWidth || camera.top !== height / 2 || count !== dolls.size) {
        count = dolls.size;
        canvas.parentElement?.style.setProperty("--line-width", (100 * count * 1.34 / width) + "%");
        previousWidth = width;
        camera.left = -width / 2;
        camera.right = width / 2;
        camera.top = height / 2;
        camera.bottom = -height / 2;
        camera.position.set(0, height * 0.433, 6);
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
    },
  };
}
