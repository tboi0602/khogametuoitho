import * as T from "three";
import { PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { readBody } from "../../../../logic/snapshot";
import type { Arena } from "../../../../logic/solo/maps/arena";
import type { BombTagView } from "../../../../logic/solo/bomb/simulation";
import type { SoloView } from "../../../../logic/solo/snapshot";
import { solidShapes } from "../../solid-shapes";
import { freeze } from "../../static-layer";
import { createTimeBombVisual } from "./bomb-model";
import { minePad } from "./quarry-equipment";
import { quarryPiece } from "./quarry-pieces";
import { quarryScenery } from "./bomb-tag-scenery";
import type { ArenaLayer } from "./arena";

function createBlastMesh() {
  const root = new T.Group();
  const flashMat = new T.MeshBasicMaterial({ color: "#fffbeb", transparent: true, opacity: 0.95 });
  const flash = new T.Mesh(new T.SphereGeometry(0.75, 14, 10), flashMat);
  root.add(flash);

  const coreMat = new T.MeshBasicMaterial({ color: "#ff4d24", transparent: true, opacity: 0.85 });
  const core = new T.Mesh(new T.SphereGeometry(1.05, 16, 12), coreMat);
  root.add(core);

  const waveMat = new T.MeshBasicMaterial({
    color: "#ffd166",
    transparent: true,
    opacity: 0.85,
    side: T.DoubleSide,
  });
  const wave = new T.Mesh(new T.RingGeometry(0.72, 1.0, 28), waveMat);
  wave.rotation.x = -Math.PI / 2;
  root.add(wave);

  const smokeMat = new T.MeshBasicMaterial({ color: "#27272a", transparent: true, opacity: 0.78 });
  const smokeGeo = new T.DodecahedronGeometry(0.55, 0);
  const puffs: { mesh: T.Mesh; dir: [number, number, number] }[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const mesh = new T.Mesh(smokeGeo, smokeMat);
    root.add(mesh);
    puffs.push({ mesh, dir: [Math.cos(a) * 2.2, 1.8 + (i % 2) * 0.9, Math.sin(a) * 2.2] });
  }

  root.visible = false;
  return {
    root,
    flash,
    flashMat,
    core,
    coreMat,
    wave,
    waveMat,
    smokeMat,
    puffs,
    dispose() {
      flash.geometry.dispose();
      core.geometry.dispose();
      wave.geometry.dispose();
      smokeGeo.dispose();
      flashMat.dispose();
      coreMat.dispose();
      waveMat.dispose();
      smokeMat.dispose();
    },
  };
}

/** Creates the 4 dynamic molten-magma barrier walls that visibly slide inward every bomb wave/round! */
function createShrinkingMagmaWalls(maxHalf: number, wallH: number) {
  const root = new T.Group();
  const span = maxHalf * 2 + 4;
  const wallMat = new T.MeshBasicMaterial({
    color: "#ff6835",
    transparent: true,
    opacity: 0.42,
    side: T.DoubleSide,
  });
  const trimMat = new T.MeshBasicMaterial({ color: "#ffb703" });
  const baseMat = new T.MeshStandardMaterial({
    color: "#ce4833",
    roughness: 0.85,
    emissive: new T.Color("#5a1204"),
  });

  function makeSide(alongX: boolean) {
    const g = new T.Group();
    const w = alongX ? span : 0.32;
    const d = alongX ? 0.32 : span;
    const sheet = new T.Mesh(new T.BoxGeometry(w, wallH, d), wallMat);
    sheet.position.y = wallH / 2;
    g.add(sheet);

    const base = new T.Mesh(new T.BoxGeometry(alongX ? span : 0.7, 0.45, alongX ? 0.7 : span), baseMat);
    base.position.y = 0.22;
    g.add(base);

    const topRail = new T.Mesh(new T.BoxGeometry(alongX ? span : 0.44, 0.16, alongX ? 0.44 : span), trimMat);
    topRail.position.y = wallH;
    g.add(topRail);

    root.add(g);
    return g;
  }

  const north = makeSide(true);
  const south = makeSide(true);
  const east = makeSide(false);
  const west = makeSide(false);

  return {
    root,
    update(half: number, seconds: number, shrinking: boolean) {
      const visible = half < maxHalf - 0.15;
      root.visible = visible;
      if (!visible) return;
      north.position.z = -half;
      south.position.z = half;
      east.position.x = half;
      west.position.x = -half;

      const scaleSpan = (half * 2 + 0.6) / span;
      north.scale.x = scaleSpan;
      south.scale.x = scaleSpan;
      east.scale.z = scaleSpan;
      west.scale.z = scaleSpan;

      const pulse = Math.sin(seconds * (shrinking ? 14 : 5));
      wallMat.opacity = (shrinking ? 0.32 : 0.19) + pulse * 0.1;
      trimMat.color.setHex(shrinking && pulse > 0 ? 0xffffff : 0xffaa00);
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.geometry.dispose();
      });
      wallMat.dispose();
      trimMat.dispose();
      baseMat.dispose();
    },
  };
}

export function bombTagArenaLayer(arena: Arena): ArenaLayer {
  const spec = arena.bombMine!;
  const s = solidShapes();
  const glow = solidShapes();
  const moving = new T.Group();

  for (const p of arena.pieces) {
    if (p.kind === "pad") minePad(s, glow, p);
    else quarryPiece(s, p);
  }
  const backdrop = solidShapes();
  quarryScenery(backdrop, spec);
  const scenery = backdrop.mesh();
  const solid = s.mesh();
  const glowMesh = glow.empty()
    ? new T.Group()
    : (() => {
        const src = glow.mesh();
        src.material.dispose();
        const m = new T.Mesh(src.geometry, new T.MeshBasicMaterial({ vertexColors: true }));
        m.castShadow = false;
        m.receiveShadow = false;
        return m;
      })();

  const dynamic = new T.Group();
  const bombPool: ReturnType<typeof createTimeBombVisual>[] = [];
  const blastPool: ReturnType<typeof createBlastMesh>[] = [];

  const magmaWalls = createShrinkingMagmaWalls(spec.half, spec.wallH);
  dynamic.add(magmaWalls.root);

  const staticGroup = new T.Group().add(solid, glowMesh, scenery);
  freeze(staticGroup);
  const group = new T.Group().add(staticGroup, dynamic);

  return {
    group,
    solid,
    bush: glowMesh,
    moving,
    syncBombTag(view: BombTagView, fighters: SoloView["fighters"], seconds: number) {
      // Grow only to the number actually in play, including custom rooms with up to nine bombs.
      while (bombPool.length < view.bombs.length) {
        const slot = createTimeBombVisual();
        bombPool.push(slot);
        dynamic.add(slot.root, slot.ring);
      }
      while (blastPool.length < view.blasts.length) {
        const slot = createBlastMesh();
        blastPool.push(slot);
        dynamic.add(slot.root);
      }
      // Sync shrinking molten hazard walls
      magmaWalls.update(view.half, seconds, view.shrinking);

      // Update active red digital time-bombs above holders' heads
      for (let i = 0; i < bombPool.length; i++) {
        const slot = bombPool[i];
        const bomb = view.bombs[i];
        if (!bomb) {
          slot.hide();
          continue;
        }
        const holder = fighters.find((f) => f.id === bomb.holder && !f.out && f.b.length);
        if (!holder) {
          slot.hide();
          continue;
        }
        const head = readBody(holder.b, PART_INDEX.head);
        const pelvis = readBody(holder.b, PART_INDEX.pelvis);
        slot.update(head, pelvis, seconds, bomb.urgency, bomb.left, bomb.hidden, bomb.id * 1.7);
      }

      // Animate multi-layer explosion blasts
      for (let i = 0; i < blastPool.length; i++) {
        const slot = blastPool[i];
        const blast = view.blasts[i];
        if (!blast) {
          slot.root.visible = false;
          continue;
        }
        const age = seconds - blast.time;
        if (age < 0 || age > 0.95) {
          slot.root.visible = false;
          continue;
        }
        const t = age / 0.95;
        slot.root.visible = true;
        slot.root.position.set(blast.at[0], blast.at[1] + 0.45, blast.at[2]);
        slot.flash.scale.setScalar(0.5 + t * 2.6);
        slot.flashMat.opacity = Math.max(0, (1 - t * 2.1) * 0.95);
        slot.core.scale.setScalar(0.65 + t * 3.8);
        slot.coreMat.opacity = Math.max(0, (1 - t * 1.15) * 0.88);
        slot.wave.scale.setScalar(0.8 + t * 6.0);
        slot.waveMat.opacity = Math.max(0, (1 - t) * 0.92);
        slot.smokeMat.opacity = Math.max(0, (1 - t) * 0.78);
        for (const p of slot.puffs) {
          p.mesh.position.set(p.dir[0] * t, p.dir[1] * t, p.dir[2] * t);
          p.mesh.scale.setScalar(0.7 + t * 1.45);
        }
      }
    },
    release() {
      magmaWalls.dispose();
      for (const b of bombPool) b.dispose();
      for (const b of blastPool) b.dispose();
    },
  };
}
