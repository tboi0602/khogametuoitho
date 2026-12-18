import { flightVisibility } from "./flight-visibility";
import { nameplates } from "./nameplates";
import { escapeHands } from "./characters/hunter/escape-hands";
import { claws } from "./characters/demon/claws";
import type { MapId } from "../../logic/maps";
import { weather } from "./atmosphere/weather";
import { lighting } from "./atmosphere/lighting";
import { sky } from "./atmosphere/sky";
import { haze } from "./atmosphere/haze";
import { viewVolume } from "./arena/chunks";
import { display } from "./quality/display";
import { stats } from "./quality/stats";
import { preference, tiers } from "./quality/tiers";
import { breeze } from "./materials/wind";
import { stylized } from "./materials/stylized";
import { grade } from "./post/grade";
import { hoofprints } from "./effects/hoofprints";
import { seated } from "./characters/hunter/seated";
import * as T from "three";
import type { View } from "../../logic/rules";
import { forestEffects } from "./effects/forest-effects";
import { changeCamera } from "./change-camera";
import { animateChange } from "./characters/demon/transform";
import { elevation } from "../../logic/water";
import { wakes } from "./effects/wakes";
import { inside } from "../../logic/forest";
import { grove } from "./arena/grove";
import { cabin } from "./arena/cabin";
import { instancedHerd } from "./characters/deer/herd";
import { valley } from "./arena/valley";
import { demon } from "./characters/demon/body";
import { hunter } from "./characters/hunter/body";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { firstPerson } from "./characters/hunter/bow";
export function renderer(
  canvas: HTMLCanvasElement,
  map: MapId,
  label: HTMLElement,
) {
  const marker = nameplates(label),
    escape = escapeHands(),
    paws = claws();
  let width = 1,
    height = 1;
  const cinematic = changeCamera(map),
    splashes = wakes(),
    wind = breeze(),
    volume = viewVolume(),
    skybox = sky(map),
    mist = haze(),
    dust = hoofprints(),
    particles = weather(map);
  const gl = new T.WebGLRenderer({ canvas, antialias: true });
  gl.autoClear = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.04, 150);
  const illumination = lighting(gl, scene, map),
    { sun, fog } = illumination,
    quality = display(gl, sun, preference()),
    metrics = stats(gl),
    post = grade(gl);
  const woods = grove(map, wind),
    land = woods.land,
    room = cabin(map),
    legs = seated(),
    landscape = valley(map),
    scouts = Array.from({ length: 9 }, () => hunter());
  const visibility = flightVisibility(land, room.group);
  room.seat.add(legs);
  const batch = instancedHerd(),
    herd = batch.models,
    beasts = Array.from({ length: 9 }, demon);
  scene.add(
    woods.group,
    skybox.mesh,
    mist.group,
    dust.group,
    room.group,
    ...scouts.map((s) => s.root),
    landscape.group,
    splashes.group,
    particles.mesh,
    batch.group,
    ...beasts.map((d) => d.root),
  );
  for (const root of [
    room.group,
    ...scouts.map((s) => s.root),
    ...beasts.map((d) => d.root),
  ])
    root.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) o.castShadow = true;
    });
  stylized(scene, wind);
  let disposed = false;
  void new GLTFLoader()
    .loadAsync("/games/mist-herd/hunter.glb")
    .then((asset) => {
      if (disposed) return;
      for (const scout of scouts) {
        scout.attach(asset);
        stylized(scout.root, wind);
      }
    })
    .catch((error) =>
      console.warn("Không tải được thợ săn, dùng mẫu dự phòng.", error),
    );
  void batch
    .load()
    .then((ready) => {
      if (ready) stylized(batch.group, wind);
    })
    .catch((error) => {
      console.warn("Không tải được hươu 3D, dùng mẫu dự phòng.", error);
    });
  const hands = new T.Scene(),
    rig = firstPerson(),
    arms = rig.group,
    fx = forestEffects(land, room.walls, room.panel),
    lens = new T.PerspectiveCamera(65, 1, 0.04, 4);
  const rim = new T.DirectionalLight(0xffe2c1, 2);
  rim.position.set(-1, 2, 1);
  hands.add(
    escape.group,
    paws.group,
    arms,
    new T.HemisphereLight(0xffefdd, 0xc4aaba, 1.75),
    rim,
  );
  scene.add(fx.root);
  const resize = () => {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    width = w;
    height = h;
    gl.setSize(w, h, false);
    for (const cam of [camera, lens]) {
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();
  let last = 0,
    gait = 0,
    phase = 0,
    rise = 0,
    lightBlend = 0;
  // Start shader compilation without compileAsync's readiness timers, which
  // can outlive the materials after a Strict Mode remount or a quick exit.
  const warmup = requestAnimationFrame(() => {
    gl.compile(scene, camera);
    gl.compile(hands, lens);
  });
  return {
    select: quality.select,
    draw(
      v: View,
      yaw: number,
      pitch: number,
      t: number,
      observer?: { x: number; y: number; z: number },
      zoom = 2,
    ) {
      const me = v.actors[v.me];
      if (!me) return;
      const { tier, scale } = quality.update(t - last);
      wind.value = t;
      metrics.start();
      const dt = Math.min(0.08, t - last),
        blend = 1 - Math.exp(-dt * 12);
      last = t;
      gait += ((me.moving ? 1 : 0) - gait) * blend;
      phase += dt * (me.running ? 13 : 8) * gait;
      lightBlend += ((v.night ? 1 : 0) - lightBlend) * dt * 3;
      const waiting = !!v.hide && v.hunter;
      rise = v.seated ? 0 : Math.min(1, rise + dt / 0.52);
      const standing = rise * rise * (3 - 2 * rise);
      const age = cinematic.sample(v, dt);
      const hideSelf = cinematic.place(
        camera,
        v,
        yaw,
        pitch,
        gait,
        phase,
        standing,
        t,
        dt,
        age,
        observer,
        zoom,
      );
      const flying = !!v.change?.spot && !observer;
      visibility(camera.position, age, flying);
      const indoors = observer
        ? observer.y < 3.6 && inside(observer) && !v.open
        : v.hunter && inside(camera.position) && camera.position.y < 3.6;
      const outdoors = flying || !indoors || v.open;
      const indoorWeight =
        flying && inside(camera.position)
          ? 1 - T.MathUtils.smoothstep(camera.position.y, 1.6, 4.5)
          : Number(indoors);
      volume.update(camera);
      illumination.update(camera, t, lightBlend, indoorWeight);
      skybox.update(camera, fog, t, lightBlend);
      particles.mesh.visible = !indoors;
      particles.update(t, tier);
      mist.update(t, tier, map === "glow" ? 1 : lightBlend);
      mist.group.visible &&= outdoors;
      fx.update(v, t);
      splashes.update(v, t);
      splashes.group.visible = outdoors;
      dust.update(v, t, camera);
      dust.group.visible = outdoors;
      woods.group.visible = landscape.group.visible = outdoors;
      if (outdoors) woods.update(camera, volume, tier, fog.far, v.berries);
      landscape.animate(t);
      legs.visible = v.hunter && standing < 1;
      room.animate(t, v.open);
      beasts.forEach((d) => (d.root.visible = false));
      let n = 0;
      let ownModel: T.Group | undefined, ownDeer: T.Group | undefined;
      herd.forEach(({ root, animate }, i) => {
        const p = v.actors[i + v.hunters];
        root.visible = !!p?.alive && !p.spirit;
        if (!p?.alive) return;
        if (
          !p.spirit &&
          i + v.hunters !== v.me &&
          !p.boost &&
          (!volume.seen(p.x, 1.6, p.z, 2.7) ||
            Math.hypot(p.x - camera.position.x, p.z - camera.position.z) >
              fog.far + 2)
        ) {
          root.visible = false;
          return;
        }
        const form = p.spirit ? beasts[n++] : null;
        const actor = root;
        root.scale.setScalar(1);
        actor.visible = true;
        if (i + v.hunters === v.me) ownDeer = actor;
        const local = i + v.hunters === v.me;
        actor.position.x = p.x;
        actor.position.z = p.z;
        const angle = -(local ? yaw : p.yaw) - actor.rotation.y;
        actor.rotation.y +=
          Math.atan2(Math.sin(angle), Math.cos(angle)) * (local ? 1 : blend);
        if (form) {
          const body = animateChange(herd[i], form, p, age, t + i, dt, map);
          if (local) ownModel = body;
        } else {
          animate(t + i, p);
          root.position.y += elevation(p, map);
        }
      });
      scouts.forEach((scout, i) => {
        const h = v.actors[i];
        scout.root.visible = i < v.hunters && h.alive && i !== v.me;
        if (!scout.root.visible) return;
        scout.root.position.set(h.x, elevation(h, map), h.z);
        scout.animate(v, t, dt, i);
      });
      legs.position.y = Math.sin(t * 2.44) * 0.009 - standing * 1.1;
      if (hideSelf) {
        if (ownDeer) ownDeer.visible = false;
        if (ownModel) ownModel.visible = false;
      }
      batch.flush(camera, volume, fog.far, tier === "low");
      post.begin(tiers[tier].post);
      fx.gas(v, herd);
      gl.clear();
      gl.render(scene, camera);
      marker(camera, v, width, height);
      paws.group.visible = !observer && me.spirit && !v.change;
      arms.visible = !observer && v.hunter && !v.night && !waiting && !v.aim;
      if (paws.group.visible)
        paws.animate(dt, t, phase, gait, me.strike, camera.aspect);
      if (arms.visible) {
        rig.animate(t, v.draw, v.ready, {
          standing,
          gait,
          phase,
          aspect: camera.aspect,
          recoil: v.flight ? Math.max(0, 0.16 - v.flight.age) : 0,
        });
      }
      escape.group.visible =
        !observer && v.hunter && me.alive && (waiting || v.night) && !v.change && !v.aim;
      if (escape.group.visible)
        escape.animate(
          dt,
          t,
          phase,
          gait,
          me.running,
          camera.aspect,
          waiting ? 1 - standing : 0,
        );
      if (arms.visible || paws.group.visible || escape.group.visible) {
        gl.clearDepth();
        gl.render(hands, lens);
      }
      post.finish();
      metrics.end(t, tier, scale);
      const matrix = camera.matrixWorld.elements;
      return {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: Math.atan2(-matrix[8], matrix[10]),
      };
    },
    dispose() {
      disposed = true;
      for (const scout of scouts) scout.dispose();
      batch.dispose();
      woods.dispose();
      cancelAnimationFrame(warmup);
      resizeObserver.disconnect();
      metrics.dispose();
      post.dispose();
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      for (const layer of [scene, hands])
        layer.traverse((o) => {
          if (o instanceof T.Mesh || o instanceof T.Points) {
            if (o instanceof T.InstancedMesh) o.dispose();
            geometries.add(o.geometry);
            materials.add(o.material);
          }
        });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      sun.shadow.dispose();
      gl.dispose();
    },
  };
}
