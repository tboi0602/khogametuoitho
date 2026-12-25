import { stepProgress } from "../../../logic/stride";
import * as T from "three";
import { gateway } from "../effects/gateway";
import { lobbyDeck } from "./lobby-deck";
import { paintStudio } from "./paint-studio";
import {
  gatewayZ,
  stations,
  maxLobbyPlayers,
  portalSeconds,
  type Seat,
} from "../../../logic/lobby";
import type { View } from "../../../logic/rules";
import type { makeDoll } from "../characters/paper-doll/body";
import type { hunter } from "../characters/hunter/body";
import { blank } from "../../../logic/paint/skin";
import { nameplates } from "../nameplates";

function nightSky(group: T.Group) {
  const sky = new T.Mesh(
    new T.SphereGeometry(43, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying float altitude;
 void main(){altitude=position.y/43.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float altitude;
 void main(){
 vec3 col=mix(vec3(.96,.29,.31),vec3(.1,.083,.36),smoothstep(-.22,.14,altitude));
 col=mix(col,vec3(.002,.007,.042),smoothstep(.05,.63,altitude));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  group.add(sky);
  const stars = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xd3f4ff }),
    1200,
  );
  const star = new T.Object3D();
  for (let i = 0; i < stars.count; i++) {
    const a = i * 2.39996,
      h = (i + 0.5) / 600 - 1,
      r = 36 * Math.sqrt(1 - h * h);
    star.position.set(Math.cos(a) * r, h * 36, Math.sin(a) * r);
    star.scale.setScalar(0.018 + (i % 9) * 0.005);
    if (!(i % 37)) star.scale.y *= 3;
    star.updateMatrix();
    stars.setMatrixAt(i, star.matrix);
  }
  group.add(stars);
  const planet = new T.Group();
  planet.position.set(-10, 4, -19);
  planet.rotation.z = 0.32;
  planet.add(
    new T.Mesh(
      new T.SphereGeometry(2.25, 40, 32),
      new T.MeshStandardMaterial({ color: 0xff9468 }),
    ),
  );
  for (const [r, w] of [
    [2.72, 0.26],
    [3.12, 0.066],
    [3.32, 0.04],
  ]) {
    const ring = new T.Mesh(
      new T.RingGeometry(r, r + w, 80),
      new T.MeshBasicMaterial({ color: 0xffda94, side: T.DoubleSide }),
    );
    ring.rotation.x = 1.31;
    planet.add(ring);
  }
  group.add(planet);
}

function crossing(p: Seat, elapsed: number, slot: number) {
  const progress = T.MathUtils.smoothstep(
    elapsed,
    0.58 + 0.085 * slot,
    2.75 + 0.085 * slot,
  );
  const dx = -p.x,
    dz = gatewayZ - p.z;
  return {
    ...p,
    steps: p.steps + stepProgress(dx, dz, false) * progress,
    x: p.x + dx * progress,
    z: p.z + dz * progress,
    turn: (Math.atan2(dx, dz) * 2) / Math.PI,
    running: false,
    progress,
  };
}

export function lobby() {
  const group = new T.Group();
  nightSky(group);
  const pulse = lobbyDeck(group),
    gate = gateway(group);
  paintStudio(group);
  const sun = new T.DirectionalLight(0xffdfa2, 2.1);
  sun.position.set(6, 8, 4);
  group.add(sun, new T.HemisphereLight(0xb6e5ff, 0xe1acff, 1.85));
  const labels = nameplates(group);
  const shade = new T.CircleGeometry(0.36, 24),
    shadowInk = new T.MeshBasicMaterial({
      color: 0x050c21,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
  const shadows = Array.from({ length: maxLobbyPlayers }, () => {
    const mesh = new T.Mesh(shade, shadowInk);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
    return mesh;
  });
  const camCenter = new T.Vector3();
  const desks = stations.map(
    ({ x, z, w, d }) =>
      new T.Box3(
        new T.Vector3(x - w / 2 - 0.06, 0, z - d / 2 - 0.06),
        new T.Vector3(x + w / 2 + 0.06, 2.48, z + d / 2 + 0.06),
      ),
  );
  let last = 0;
  let portalStart: number | undefined;
  function update(
    v: View,
    id: string,
    camera: T.PerspectiveCamera,
    look: { yaw: number; pitch: number; zoom: number; painting?: boolean },
    figure: (id: string) => ReturnType<typeof makeDoll>,
    seeker: ReturnType<typeof hunter>,
    skins: Map<string, string>,
  ) {
    const now = performance.now() / 1000;
    // Follow host time, filling in the gaps between network updates.
    if (v.phase === "portal") {
      const start = now - (portalSeconds - v.time);
      if (portalStart === undefined || Math.abs(start - portalStart) > 0.14)
        portalStart = start;
    } else portalStart = undefined;
    const elapsed =
      portalStart === undefined
        ? 0
        : Math.min(portalSeconds, now - portalStart);
    gate(elapsed, now, v.phase === "lobby");
    pulse.visible = v.phase === "lobby";
    pulse.material.opacity = 0.58 + 0.36 * Math.sin(now * 4);
    for (const shadow of shadows) shadow.visible = false;
    const local = v.lobby.find((p) => p.id === id);
    if (!local || v.phase !== "lobby") labels.hideUnused(new Set());
    if (!local) return;
    const activeLabels = new Set<string>();
    const watching = !v.solo && v.seekers.includes(id);
    const target = new T.Vector3();
    for (const [i, seat] of v.lobby.entries()) {
      const staying =
        v.phase === "portal" && !v.solo && v.seekers.includes(seat.id);
      // Only the viewer's own hunter model is drawn; fellow hunters stay as plain figures.
      const hunting = staying && seat.id === id;
      const p =
        v.phase === "portal" && !staying
          ? crossing(seat, elapsed, i)
          : { ...seat, progress: 0 };
      if (p.id === id) target.set(p.x, 0.92, p.z);
      const shadow = shadows[i];
      shadow.visible = p.progress < 0.99;
      shadow.position.set(p.x, 0.018, p.z);
      if (v.phase === "lobby") {
        activeLabels.add(p.id);
        labels.update(p.id, p.name, p.x, 1.76 + (i % 2) * 0.3, p.z, true);
      }
      // The practice camera renders the local hunter with their paint gun.
      if (v.phase === "hide" && p.id === id && !look.painting) continue;
      if (hunting) {
        shadow.visible = watching;
        seeker.group.visible = watching;
        seeker.update(
          {
            x: p.x,
            z: p.z,
            yaw: Math.atan2(-p.x, p.z - gatewayZ),
            pitch: 0,
          },
          skins.get(p.id) ?? p.skin ?? blank,
        );
        continue;
      }
      const actor = figure(p.id);
      actor.update(
        { ...p, pose: v.phase === "portal" ? 0 : (p.pose ?? 0) },
        skins.get(p.id) ?? p.skin ?? blank,
        false,
        true,
      );
      actor.group.visible = p.progress < 0.999;
      const scale = 1 - T.MathUtils.smoothstep(p.progress, 0.9, 1);
      actor.group.scale.multiplyScalar(scale);
      actor.group.position.y = (1 - scale) * 1.1;
    }
    labels.hideUnused(activeLabels);
    const transiting = v.phase === "portal";
    if (!last || now - last > 0.3) camCenter.copy(target);
    else camCenter.lerp(target, 1 - Math.exp(-(now - last) * 22));
    last = now;
    const yaw = transiting
      ? Math.atan2(-local.x, local.z - gatewayZ)
      : look.yaw;
    const pitch = transiting
      ? 0.22
      : T.MathUtils.clamp(-look.pitch, look.painting ? -0.6 : 0.06, 1.2);
    const push = watching
      ? 0
      : T.MathUtils.smoothstep(elapsed, 2.32, portalSeconds);
    const zoom = transiting
      ? 3.15 - 2.92 * push
      : T.MathUtils.clamp(look.zoom, look.painting ? 1.05 : 1.6, 5.4);
    camera.position.set(
      camCenter.x - Math.sin(yaw) * Math.cos(pitch) * zoom,
      camCenter.y + Math.sin(pitch) * zoom + 0.56 * push,
      camCenter.z + Math.cos(yaw) * Math.cos(pitch) * zoom,
    );
    if (!transiting) {
      const ray = new T.Ray(
        camCenter,
        camera.position.clone().sub(camCenter).normalize(),
      );
      for (const bounds of desks) {
        const hit = ray.intersectBox(bounds, new T.Vector3());
        if (
          hit &&
          camCenter.distanceTo(hit) < camCenter.distanceTo(camera.position)
        )
          ray.at(
            Math.max(0.16, hit.distanceTo(camCenter) - 0.095),
            camera.position,
          );
      }
    }
    camera.lookAt(camCenter.x, camCenter.y + 0.6 * push, camCenter.z);
  }
  return { group, update, dispose: labels.dispose };
}
