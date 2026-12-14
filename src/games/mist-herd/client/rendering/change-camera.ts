import { hunterFlight } from "./hunter-flight";
import * as T from "three";
import { warningEnd, morphEnd, duration } from "../../logic/transformation";
import { elevation } from "../../logic/water";
import type { View } from "../../logic/rules";
import { chaseCamera } from "./chase-camera";
import { inside } from "../../logic/forest";
import { demonView } from "./characters/demon/claws";
import type { MapId } from "../../logic/maps";

const ease = T.MathUtils.smoothstep;
export function changeCamera(map: MapId) {
  const chase = chaseCamera(map),
    first = new T.PerspectiveCamera(),
    fly = hunterFlight();
  let stamp = -1,
    age = 0;
  // Interpolate the event clock locally between authoritative updates.
  function sample(v: View, dt: number) {
    if (!v.change) return v.night ? duration : 0;
    if (stamp !== v.change.tick) {
      stamp = v.change.tick;
      age = v.change.age < 0.35 ? 0 : v.change.age;
    } else
      age = Math.min(
        v.change.age + 0.08,
        age +
          dt * (1 + Math.min(0.5, Math.max(0, v.change.age - age - dt) * 5)),
      );
    return age;
  }
  function place(
    camera: T.PerspectiveCamera,
    v: View,
    yaw: number,
    pitch: number,
    gait: number,
    phase: number,
    standing: number,
    t: number,
    dt: number,
    age: number,
    observer?: { x: number; y: number; z: number },
    zoom = 2,
  ) {
    const me = v.actors[v.me],
      ground = elevation(me, map);
    let fov =
      !observer && v.aim && v.hunter && !v.night
        ? T.MathUtils.radToDeg(
            2 * Math.atan(Math.tan(T.MathUtils.degToRad(65 / 2)) / zoom),
          )
        : 65;
    let hide = false;
    if (observer) {
      camera.position.set(observer.x, observer.y, observer.z);
      camera.rotation.set(pitch, -yaw, 0, "YXZ");
    } else if (v.hunter) {
      camera.position.set(
        me.x,
        ground +
          1.27 +
          0.26 * standing +
          0.015 * gait * Math.sin(phase * 2) +
          0.008 * Math.sin(t * 2.44),
        me.z,
      );
      camera.rotation.set(pitch, -yaw, 0, "YXZ");
      if (v.change?.spot) fov = fly(camera, v, age);
    } else {
      const mix = me.spirit ? ease(age, morphEnd, duration) : 0;
      if (mix < 1) {
        const elev = T.MathUtils.clamp(0.29 - pitch, 0.04, 0.89);
        const back = chase(me, yaw, 5.2 * Math.cos(elev), v.open, dt);
        const focus = 1.28 + ground + 0.57 * ease(age, warningEnd, morphEnd);
        camera.position.set(
          me.x - Math.sin(yaw) * back,
          Math.min(
            inside(me) ? 3.13 : 3.76 + Math.max(0, ground),
            focus + 0.44 + back * Math.tan(elev),
          ),
          me.z + Math.cos(yaw) * back,
        );
        camera.rotation.set(
          -Math.atan2(camera.position.y - focus, back + 0.88),
          -yaw,
          0,
          "YXZ",
        );
        hide = back * (1 - mix) < 1.1;
      }
      if (me.spirit) {
        demonView(first, me, yaw, pitch, gait, phase, map);
        if (mix === 1) {
          camera.position.copy(first.position);
          camera.quaternion.copy(first.quaternion);
          hide = true;
        } else {
          camera.position.lerp(first.position, mix);
          camera.quaternion.slerp(first.quaternion, mix);
        }
        fov += 8 * ease(age, warningEnd, morphEnd) * (1 - mix);
      }
    }
    if (v.change && !observer)
      camera.rotateZ(
        0.009 * Math.sin(39 * age) * Math.sin((Math.PI * age) / duration),
      );
    if (Math.abs(camera.fov - fov) > 0.005) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 18));
      camera.updateProjectionMatrix();
    }
    return hide;
  }
  return { sample, place };
}
