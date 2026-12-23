import { stride } from "../paper-doll/gait";
import * as T from "three";
import type { Eye } from "../../../../logic/sight";
import { sculpt } from "../paper-doll/surface";
import {
  crouchPose,
  dollScale,
  localBones,
  type Bone,
} from "../../../../logic/doll";
import { blank, rows, side } from "../../../../logic/paint/skin";
import { surfacePaint } from "../../../painting/surface-paint";
import { paintRifle } from "./paint-rifle";

function bone(index: number, a: number[], b: number[], r: number): Bone {
  return {
    index,
    x: a[0],
    y: a[1],
    z: a[2],
    dx: b[0] - a[0],
    dy: b[1] - a[1],
    dz: b[2] - a[2],
    r,
  };
}

// Standing or crouching: right clay hand holds the paint rifle cleanly along the
// right side/hip, while the left arm stays free and swings naturally when moving.
const shoulderY = (crouch: boolean) => (crouch ? 0.417 : 0.684);
const gripRight = (crouch: boolean) =>
  crouch ? [0.196, 0.212, -0.128] : [0.196, 0.418, -0.128];
// Rifle origin sits slightly above/forward of the pistol grip mesh (build-paint-rifle.py)
// so the right hand wraps dead-center around the grip and the stock tucks cleanly below the elbow.
const rifleMount = (crouch: boolean): [number, number, number] => {
  const hand = gripRight(crouch);
  return [hand[0], hand[1] + 0.036, hand[2] - 0.032];
};

const armPivotY = 0.675;
const armSwing = 0.54;

// Add natural opposite-phase left-arm swing to the standing walk morphs while
// keeping the right gun-holding arm rock-steady on the rifle grip.
function attachLeftArmSwing(geometry: T.BufferGeometry) {
  const pos = geometry.attributes.position;
  const morphs = geometry.morphAttributes.position;
  if (!morphs || morphs.length < 2) return;
  for (const [index, direction] of [-1, 1].entries()) {
    const delta = morphs[index];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      if (x > -0.122 || y < 0.2 || y > 0.7) continue;
      const wx = T.MathUtils.smoothstep(-x, 0.122, 0.155);
      const wy = 1 - T.MathUtils.smoothstep(y, 0.6, 0.68);
      const weight = wx * wy;
      if (weight <= 0) continue;
      // Opposite to the left leg: swings back (+Z) when the left leg steps forward (-Z).
      const angle = direction * weight * armSwing;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      delta.setXYZ(
        i,
        0,
        (y - armPivotY) * (c - 1) - z * s,
        (y - armPivotY) * s + z * (c - 1),
      );
    }
    delta.needsUpdate = true;
  }
}

function carryPose(crouch: boolean) {
  const basePose = crouch ? crouchPose : 0;
  // Standing keeps the exact default hanging left arm (index 2) from localBones(0);
  // crouch replaces index 2 with a natural relaxed arm resting down at the left side.
  const rig = localBones(basePose).filter((b) =>
    crouch ? b.index !== 2 && b.index !== 4 : b.index !== 4,
  );
  const y = shoulderY(crouch);
  const rHand = gripRight(crouch);
  const rElbow = crouch ? [0.186, 0.322, 0.01] : [0.186, 0.542, 0.01];
  rig.push(
    bone(4, [0.098, y, 0], rElbow, 0.045),
    bone(4, rElbow, rHand, 0.043),
  );
  if (crouch) {
    const lCap = [-0.17, y - 0.017, 0];
    rig.push(
      bone(2, [-0.098, y, 0], lCap, 0.045),
      bone(2, lCap, [-0.184, 0.145, -0.045], 0.045),
    );
  }
  const geometry = sculpt(basePose, rig);
  if (!crouch) attachLeftArmSwing(geometry);
  return geometry;
}

// Lying on the belly: right hand holds the rifle along the right side while
// the left forearm rests naturally on the floor for support.
export const proneGrip = {
  right: [0.185, 0.132, -0.395],
  left: [-0.145, 0.052, -0.42],
};
function proneRig() {
  const rig: Bone[] = [
    bone(0, [0, 0.25, -0.33], [0, 0.265, -0.34], 0.112),
    bone(1, [0, 0.185, -0.21], [0, 0.225, -0.27], 0.054),
    bone(1, [0, 0.12, 0.14], [0, 0.165, -0.18], 0.076),
  ];
  for (const s of [-1, 1]) {
    rig.push(
      bone(1, [s * 0.024, 0.115, 0.14], [s * 0.028, 0.16, -0.18], 0.068),
      bone(
        s < 0 ? 3 : 5,
        [s * 0.066, 0.072, 0.14],
        [s * 0.07, 0.048, 0.48],
        0.048,
      ),
    );
    const arm = s < 0 ? 2 : 4,
      elbow = s < 0 ? [-0.168, 0.056, -0.26] : [0.18, 0.056, -0.25],
      hand = s < 0 ? proneGrip.left : proneGrip.right;
    rig.push(
      bone(arm, [s * 0.098, 0.17, -0.16], elbow, 0.045),
      bone(arm, elbow, hand, 0.043),
    );
  }
  return sculpt(8, rig);
}

const carryYaw = 0;
const proneYaw = 0;

/**
 * Seeker / Hunter matching the original Meccha Chameleon:
 * - Same 1:1 white chubby clay mannequin body (1.48 m tall) — no red suit or visor.
 * - Inherits any face or pattern the player painted in the Lounge.
 * - Holds the splatter-painted shotgun one-handed in the right hand while the
 *   free left arm hangs and swings naturally while moving.
 */
export function hunter() {
  const group = new T.Group();
  const models = [carryPose(false), carryPose(true), proneRig()];
  const paint = surfacePaint((pose) =>
    pose === crouchPose ? models[1] : pose === 8 ? models[2] : models[0],
  );
  const map = new T.DataTexture(paint.data, side, rows * 6);
  map.colorSpace = T.SRGBColorSpace;
  map.minFilter = map.magFilter = T.LinearFilter;
  const skinMat = new T.MeshStandardMaterial({ map, roughness: 0.68 });
  skinMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float occlusion; varying float vCavity;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvCavity = occlusion;",
      );
    shader.fragmentShader =
      "varying float vCavity;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        [
          "float facing = clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);",
          "float edge = 1.0 - smoothstep(0.0, 0.78, facing);",
          "float underside = smoothstep(0.08, 1.0, -normal.y);",
          "float shade = (1.0 - 0.16 * edge - 0.12 * underside) * vCavity;",
          "float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));",
          "vec3 neutralLight = mix(outgoingLight, vec3(lum), 0.68);",
          "vec3 clay = (min(neutralLight, vec3(1.0)) * 0.44 + vec3(0.55)) * vec3(0.985, 0.975, 0.955);",
          "outgoingLight = mix(clay, diffuseColor.rgb * (0.45 + 0.55 * clamp(outgoingLight, 0.0, 1.2)), diffuseColor.a) * shade;",
          "diffuseColor.a = 1.;",
          "#include <opaque_fragment>",
        ].join("\n"),
      );
  };
  const body = new T.Mesh(models[0], skinMat);
  body.castShadow = true;
  body.receiveShadow = true;
  const walk = stride(body);
  const toy = paintRifle();
  toy.scale.setScalar(0.84);
  toy.rotation.order = "YXZ";
  group.add(body, toy);
  group.scale.setScalar(dollScale);

  return {
    group,
    dispose() {
      toy.userData.dispose?.();
      models.forEach((m) => m.dispose());
      map.dispose();
      skinMat.dispose();
    },
    update(e: Eye, skin = blank) {
      const bodyYaw = e.facing ?? e.yaw;
      const aligned = Math.max(0, Math.cos(bodyYaw - e.yaw));
      group.position.set(e.x, e.y ?? 0, e.z);
      group.rotation.y = -bodyYaw;
      walk(e, !e.crouch && !e.prone);
      if (paint.sync(skin)) map.needsUpdate = true;
      if (e.prone) {
        body.geometry = models[2];
        toy.position.set(
          proneGrip.right[0],
          proneGrip.right[1] + 0.036,
          proneGrip.right[2] - 0.032,
        );
        toy.rotation.y = proneYaw;
        toy.rotation.x =
          Math.max(-0.25, Math.min(1.1, e.pitch * 0.9)) * aligned;
        return;
      }
      const crouched = !!e.crouch;
      body.geometry = models[crouched ? 1 : 0];
      const mount = rifleMount(crouched);
      toy.position.set(mount[0], mount[1], mount[2]);
      toy.rotation.y = carryYaw;
      toy.rotation.x =
        Math.max(-0.42, Math.min(0.68, e.pitch * 0.65)) * aligned;
    },
  };
}
