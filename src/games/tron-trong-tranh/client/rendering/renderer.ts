import type { MapId } from "../../logic/maps/catalog";
import { landscape } from "./arena/landscape";
import { dollCamera, cameraReach } from "./camera-clearance";
import { cameraBoom } from "./camera-boom";
import { lobby } from "./arena/lobby";
import { adaptiveRatio, viewport } from "./resolution";
import { surfaceSampler } from "../painting/surface-sampler";
import { paintMarks } from "./effects/paint-marks";
import { paintBurst } from "./effects/paint-burst";

import { shapes } from "./characters/paper-doll/surface";
import * as T from "three";
import { classroom } from "./arena/classroom";
import { hunter } from "./characters/hunter/body";
import { paintBlaster } from "./characters/hunter/paint-blaster";
import { lightArena } from "./arena/lighting";
import { makeDoll } from "./characters/paper-doll/body";
import { forward, origin, practiceTarget } from "../../logic/sight";

import { colors, blank, uniform } from "../../logic/paint/skin";
import type { View } from "../../logic/rules";
export function stage(canvas: HTMLCanvasElement, mapId: MapId = "school") {
  const gl = new T.WebGLRenderer({ canvas, antialias: true });
  const ratio = adaptiveRatio(),
    resize = viewport();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(69, 1, 0.025, 72);
  scene.background = new T.Color(colors[1]);
  const hall = lobby(),
    arena = new T.Group();
  scene.add(hall.group, arena);
  const room = mapId === "school" ? classroom() : landscape(mapId);
  const marks = paintMarks(room);
  scene.add(marks.group);
  const burst = paintBurst();
  scene.add(burst.spray);
  const models = shapes();
  // Build the two running meshes before the first sprint.
  models.run(false);
  models.run(true);
  const seeker = hunter();
  const handheld = paintBlaster();
  camera.add(handheld);
  handheld.position.set(0.19, -0.17, -0.41);
  handheld.scale.setScalar(0.68);
  scene.add(camera);
  const lighting = lightArena(arena, gl, mapId);
  arena.add(room);
  scene.add(seeker.group);
  const figures = new Map<string, ReturnType<typeof makeDoll>>();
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
    },
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    resize(gl, camera, w, h, ratio(performance.now(), w, h));
    const reveal = v.phase === "reveal" || v.phase === "end";
    const me = v.dolls.find((d) => d.id === id);
    sampler.setPose(me?.crouch ? 1 : (me?.pose ?? 0));
    const subject = reveal ? v.dolls[look.focus % v.dolls.length] : me;
    const viewingHunter = v.phase === "seek" && (id === v.seeker || me?.caught);
    practice.group.visible = v.phase === "hide" && !me;
    handheld.visible = false;
    seeker.group.visible = v.phase === "seek" && !viewingHunter;
    if (seeker.group.visible) seeker.update(v.eye);
    for (const figure of figures.values()) figure.group.visible = false;
    const atGate = v.phase === "lobby" || v.phase === "portal";
    hall.group.visible = atGate || practice.group.visible;
    arena.visible = !hall.group.visible;
    if (hall.group.visible) {
      seeker.group.visible = false;
      hall.update(v, id, camera, look, figureFor, seeker);
      if (atGate) {
        gl.render(scene, camera);
        return;
      }
    }
    for (const d of v.dolls) {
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
      handheld.position.z =
        -0.41 + Math.max(0, look.kick - performance.now()) * 0.00045;
    } else {
      const { center, back, reach } = dollCamera({ ...subject, mapId }, look);
      const distance = look.painting
        ? reach
        : extend("doll:" + subject.id, reach, performance.now());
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
    // No moving shadow casters while the local hunter is in first person.
    const fixedShadows =
      v.phase === "seek" && viewingHunter && !seeker.group.visible;
    gl.shadowMap.autoUpdate = !fixedShadows;
    if (fixedShadows && lastHits !== v.hits) gl.shadowMap.needsUpdate = true;
    lastHits = fixedShadows ? v.hits : -1;
    gl.render(scene, camera);
  }
  function dispose() {
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });

    seeker.dispose();
    models.dispose();
    burst.spray.dispose();
    lighting.dispose();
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
