import type { MapId } from "../../logic/maps/catalog";
import { landscape } from "./arena/landscape";
import { dollCamera, cameraReach, nearPlane } from "./camera-clearance";
import { cameraBoom } from "./camera-boom";
import { lobby } from "./arena/lobby";
import { adaptiveRatio, viewport } from "./resolution";
import { surfaceSampler } from "../painting/surface-sampler";
import { paintMarks } from "./effects/paint-marks";
import { paintBurst } from "./effects/paint-burst";
import { nameplates } from "./nameplates";

import { shapes } from "./characters/paper-doll/surface";
import * as T from "three";
import { hunter } from "./characters/hunter/body";
import { heldRifle } from "./characters/hunter/paint-rifle";
import { lightArena } from "./arena/lighting";
import { postProcessing } from "./post-processing";
import { makeDoll } from "./characters/paper-doll/body";
import { forward, origin, practiceTarget } from "../../logic/sight";

import { colors, blank, uniform } from "../../logic/paint/skin";
import type { View } from "../../logic/rules";
export function stage(canvas: HTMLCanvasElement, mapId: MapId = "mansion") {
  const gl = new T.WebGLRenderer({ canvas, antialias: true });
  const ratio = adaptiveRatio(),
    resize = viewport();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(69, 1, 0.025, 72);
  scene.background = new T.Color(colors[1]);
  const hall = lobby(),
    arena = new T.Group();
  scene.add(hall.group, arena);
  const room = landscape(mapId);
  const marks = paintMarks(room);
  scene.add(marks.group);
  const burst = paintBurst();
  scene.add(burst.spray);
  const models = shapes();
  // Build the two running meshes before the first sprint.
  models.run(false);
  models.run(true);
  const seeker = hunter();
  const held = heldRifle();
  const handheld = held.group;
  camera.add(handheld);
  scene.add(camera);
  const lighting = lightArena(scene, arena, gl, mapId);
  const post = postProcessing(gl, scene, camera);
  arena.add(room);
  scene.add(seeker.group);
  const partners = new Map<string, ReturnType<typeof hunter>>();
  function partnerFor(id: string) {
    let model = partners.get(id);
    if (!model) {
      model = hunter();
      partners.set(id, model);
      scene.add(model.group);
    }
    return model;
  }
  const figures = new Map<string, ReturnType<typeof makeDoll>>();
  const labels = nameplates(scene);
  function figureFor(id: string) {
    let figure = figures.get(id);
    if (!figure) {
      figure = makeDoll(models);
      figures.set(id, figure);
      scene.add(figure.group);
    }
    return figure;
  }
  const practice = makeDoll(models);
  practice.update(practiceTarget, uniform(7), false);
  scene.add(practice.group);
  const sampler = surfaceSampler(canvas, gl, scene, camera, figures, mapId);
  const extend = cameraBoom();
  /** Move the near clip plane; the doll camera uses it to cut away walls. */
  function clip(near: number) {
    if (Math.abs(camera.near - near) < 1e-4) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  let lastHits = -1;
  function draw(
    v: View,
    id: string,
    skins: Map<string, string>,
    look: {
      yaw: number;
      pitch: number;
      zoom: number;
      focus: number;
      outline: boolean;
      replay: boolean;
      third: boolean;
      painting: boolean;
      kick: number;
      watch?: string;
    },
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const density = ratio(performance.now(), w, h);
    resize(gl, camera, w, h, density);
    clip(nearPlane);
    const reveal = v.phase === "reveal" || v.phase === "end";
    const me = v.dolls.find((d) => d.id === id);
    sampler.setPose(me?.crouch ? 1 : (me?.pose ?? 0));
    const watched = !reveal && look.watch
      ? v.dolls.find((d) => d.id === look.watch)
      : undefined;
    const subject = reveal ? v.dolls[look.focus % v.dolls.length] : (watched ?? me);
    const viewingHunter =
      !watched && v.phase === "seek" && (id === v.seeker || me?.caught);
    practice.group.visible = v.phase === "hide" && !me;
    handheld.visible = false;
    seeker.group.visible = v.phase === "seek" && !viewingHunter;
    if (seeker.group.visible) seeker.update(v.eye);
    // Other seekers (extra hunters, or hiders recruited in Increasing Oni).
    for (const model of partners.values()) model.group.visible = false;
    if (v.phase === "seek")
      for (const o of v.others) {
        const model = partnerFor(o.id);
        model.group.visible = true;
        model.update(o.eye);
      }
    for (const figure of figures.values()) figure.group.visible = false;
    const atGate = v.phase === "lobby" || v.phase === "portal";
    hall.group.visible = atGate || practice.group.visible;
    arena.visible = !hall.group.visible;
    if (hall.group.visible) {
      seeker.group.visible = false;
      hall.update(v, id, camera, look, figureFor, seeker, skins);
      if (atGate) {
        post.render(w, h, density);
        return;
      }
    }
    for (const d of v.dolls) {
      // Only teammates get tags: never your own, and seekers never see a
      // hider's name before the reveal.
      const tagged =
        d.id !== id && (reveal || (!d.caught && !v.seekers.includes(id)));
      labels.update(d.id, d.name, d.x, (d.y ?? 0) + (d.crouch ? 1.15 : 1.62), d.z, tagged);
      if (d.mark) {
        const hit = marks.stamp(d.id, d.mark, () =>
          figureFor(d.id).palette(
            skins.get(d.id) ?? blank,
            d.crouch ? 1 : d.pose,
          ),
        );
        if (hit) burst.impact(hit, look.kick);
      }
      if (d.caught && !reveal) continue;
      const figure = figureFor(d.id);
      figure.group.visible = true;
      figure.update(
        { ...d, mapId },
        skins.get(d.id) ?? blank,
        reveal && look.outline && subject === d,
        v.phase === "hide" && !look.painting,
      );
    }
    labels.hideUnused(new Set(v.dolls.map((d) => d.id)));
    if (viewingHunter || !subject || (reveal && look.replay && subject.peek)) {
      const local =
        (viewingHunter && id === v.seeker) || practice.group.visible;
      const eye =
        reveal && subject?.peek
          ? subject.peek
          : local
            ? { ...v.eye, yaw: look.yaw, pitch: look.pitch, third: look.third }
            : v.eye;
      const dir = forward(eye),
        o = origin(eye);
      const back = { x: -dir.x, y: -dir.y, z: -dir.z };
      const reach = eye.third
        ? Math.max(
            0,
            Math.min(
              eye.prone ? 1.95 : 3.1,
              practice.group.visible ? 3.1 : cameraReach(o, back, mapId),
            ),
          )
        : 0;
      const boom = extend(
        eye.third ? "hunter" : "first",
        reach,
        performance.now(),
      );
      camera.position.copy(o).addScaledVector(new T.Vector3().copy(back), boom);
      camera.lookAt(o.x + dir.x, o.y + dir.y, o.z + dir.z);
      seeker.group.visible = boom > (eye.prone ? 0.91 : 0.52);
      if (seeker.group.visible) seeker.update(eye);
      handheld.visible = !seeker.group.visible;
      held.kick(Math.min(1, Math.max(0, look.kick - performance.now()) / 135));
    } else {
      const { center, back, reach, near } = dollCamera({ ...subject, mapId }, look);
      const distance = look.painting
        ? reach
        : extend("doll:" + subject.id, reach, performance.now());
      // While the zoom eases, keep the clip at the same distance from the doll.
      clip(Math.max(nearPlane, near - (reach - distance)));
      camera.position.set(
        center.x + back.x * distance,
        center.y + back.y * distance,
        center.z + back.z * distance,
      );
      camera.lookAt(center.x - back.x, center.y - back.y, center.z - back.z);
    }
    burst.update(
      camera,
      practice.group.visible ? hall.group : room,
      look.kick,
      performance.now(),
    );
    const shadowMoved = lighting.update(camera);
    // No moving shadow casters while the local hunter is in first person.
    const fixedShadows =
      v.phase === "seek" && viewingHunter && !seeker.group.visible;
    gl.shadowMap.autoUpdate = !fixedShadows;
    if (fixedShadows && (lastHits !== v.hits || shadowMoved)) gl.shadowMap.needsUpdate = true;
    lastHits = fixedShadows ? v.hits : -1;
    post.render(w, h, density);
  }
  function dispose() {
    handheld.userData.dispose?.();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          for (const value of Object.values(m)) if (value instanceof T.Texture) value.dispose();
          m.dispose();
        }
      }
    });

    seeker.dispose();
    for (const model of partners.values()) model.dispose();
    labels.dispose();
    hall.dispose?.();
    models.dispose();
    burst.spray.dispose();
    lighting.dispose();
    post.dispose();
    sampler.dispose();
    gl.dispose();
  }
  return {
    draw,
    brushDiameter: sampler.brushDiameter,
    pick: sampler.pick,
    contact: sampler.contact,
    dispose,
  };
}
