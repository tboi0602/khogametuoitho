import { qYaw, v3 } from "../../math";
import { GRAVITY, RAPIER, propGroups, worldGroups, type RigidBody, type World } from "../../physics";
import { bicycleRow, rackPosts, type Fitting } from "../maps/school/fittings";
import { cupboardBody } from "../maps/school/openings";
import { leafPose, leaves, type Panel } from "../maps/school/panels";
import { flagBase, gate, grounds, point } from "../maps/school/plan";
import { campusRoofs, roofQuaternion } from "../maps/school/roofs";
import type { Solid } from "../maps/school/structures";
import { turfHeight } from "../maps/school/turf";

export type PanelBody = {
  panel: Panel;
  side: number;
  body: RigidBody;
  lastFraction: number;
};

export type SchoolPhysics = {
  world: World;
  panelBodies: PanelBody[];
  teacherBody: RigidBody;
};

function addFixedBox(
  world: World,
  ground: RigidBody,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  groups = worldGroups,
  friction = 0.85,
) {
  if (w <= 0.005 || h <= 0.005 || d <= 0.005) return;
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setTranslation(x, y, z)
      .setFriction(friction)
      .setCollisionGroups(groups),
    ground,
  );
}

/**
 * Builds an exact Rapier3D trimesh collider for a rolling or raised grassy lawn mound
 * (`turfHeight`) so ragdolls walk cleanly UP AND OVER the hills without ever clipping through!
 */
function addLawnTrimesh(world: World, ground: RigidBody, p: Fitting & { kind: "garden" }) {
  const cols = p.rolling ? 20 : 12;
  const rows = p.rolling ? 14 : 8;
  const verts = new Float32Array((cols + 1) * (rows + 1) * 3);
  let ptr = 0;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows - 0.5;
    const wz = p.z + v * p.d;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols - 0.5;
      const wx = p.x + u * p.w;
      const wy = turfHeight(u, v, p.rolling);
      verts[ptr++] = wx;
      verts[ptr++] = wy;
      verts[ptr++] = wz;
    }
  }
  const indices = new Uint32Array(cols * rows * 6);
  let idx = 0;
  const stride = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices[idx++] = a;
      indices[idx++] = c;
      indices[idx++] = b;
      indices[idx++] = b;
      indices[idx++] = c;
      indices[idx++] = d;
    }
  }
  world.createCollider(
    RAPIER.ColliderDesc.trimesh(verts, indices).setFriction(0.92).setCollisionGroups(worldGroups),
    ground,
  );
}

function panelLeafWorld(panel: Panel, side: number, fraction: number) {
  const { x: lx, z: lz, angle, w } = leafPose(panel, side, fraction);
  const worldPos = point(panel, lx, lz);
  const baseYaw = (panel.turn * Math.PI) / 2;
  // Matches Three.js `leaf.makeRotationY(pose.angle).premultiply(basis)` in moving-panels.ts.
  const yaw = baseYaw + angle;
  return { x: worldPos.x, y: panel.y, z: worldPos.z, yaw, w };
}

/**
 * Builds a real Rapier3D physics world directly from the THCS Nguyễn Thái Bình campus
 * structures, rolling grass hills, furniture fittings, and animated door/window/cupboard panels
 * so every character runs smoothly on Lật Đật's native ragdoll physics (`createRagdoll` + `steer`).
 */
export function createSchoolPhysics(parts: Solid[], props: Fitting[], panels: Panel[]): SchoolPhysics {
  const world = new RAPIER.World(v3(0, GRAVITY, 0));
  world.integrationParameters.maxCcdSubsteps = 1;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());

  // 1. Solid continuous ground slab covering campus + front gate apron.
  const groundCx = (grounds.west + grounds.east) / 2;
  const groundCz = (grounds.north + grounds.south) / 2;
  addFixedBox(world, ground, groundCx, -0.5, groundCz, 280, 1.0, 280);

  // Non-grabbable (`boundary: true`, friction 0) anti-escape perimeter walls:
  // blocks climbing over all 4 school fences & over the gate arch, while leaving the front gate open
  // strictly inside the paved front gate apron & brick flower beds (`bồn hoa`, x <= gate.x + gate.apron).
  const boundary = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setUserData({ boundary: true }));
  const { west, east, north, south } = grounds;
  const gateMinZ = gate.z - gate.shared;
  const gateMaxZ = gate.z + gate.post;
  const apronEast = gate.x + gate.apron;
  const wallH = 24;
  const t = 0.5;
  addFixedBox(world, boundary, (west + east) / 2, wallH / 2, north - 0.12, east - west + 1.0, wallH, t, worldGroups, 0);
  addFixedBox(world, boundary, (west + east) / 2, wallH / 2, south + 0.12, east - west + 1.0, wallH, t, worldGroups, 0);
  addFixedBox(world, boundary, west - 0.12, wallH / 2, (north + south) / 2, t, wallH, south - north + 1.0, worldGroups, 0);
  addFixedBox(world, boundary, east + 0.12, wallH / 2, (north + gateMinZ) / 2, t, wallH, gateMinZ - north + 0.2, worldGroups, 0);
  addFixedBox(world, boundary, east + 0.12, wallH / 2, (gateMaxZ + south) / 2, t, wallH, south - gateMaxZ + 0.2, worldGroups, 0);
  // Seal above the front gate archway so players cannot climb over the gate roof.
  addFixedBox(
    world,
    boundary,
    east + 0.12,
    6.1 + (wallH - 6.1) / 2,
    (gateMinZ + gateMaxZ) / 2,
    0.8,
    wallH - 6.1,
    gateMaxZ - gateMinZ + 0.4,
    worldGroups,
    0,
  );
  // Enclose the front gate outer apron strictly along the north/south brick flower beds (`bồn hoa`) & outer stone curb.
  addFixedBox(world, boundary, (east + apronEast) / 2, wallH / 2, gateMinZ - 0.12, gate.apron + 0.6, wallH, t, worldGroups, 0);
  addFixedBox(world, boundary, (east + apronEast) / 2, wallH / 2, gateMaxZ + 0.12, gate.apron + 0.6, wallH, t, worldGroups, 0);
  addFixedBox(world, boundary, apronEast + 0.12, wallH / 2, (gateMinZ + gateMaxZ) / 2, t, wallH, gateMaxZ - gateMinZ + 0.8, worldGroups, 0);

  // 2. All architectural walls, floors, stairs, podiums, and flagpole base steps.
  // IMPORTANT: Skip `"pane"`! Window openings are sealed by real opening kinematic shutters below,
  // so opening any corridor/classroom window with E leaves a real jump-through opening!
  // Put perimeter `"fence"` segments on `boundary` so players cannot spider-climb the outer school wall.
  for (const b of parts) {
    if (b.finish === "pane") continue;
    const h = b.top - b.bottom;
    if (h <= 0.005) continue;
    const targetBody = b.finish === "fence" ? boundary : ground;
    addFixedBox(world, targetBody, b.x, b.bottom + h / 2, b.z, b.w, h, b.d, worldGroups, b.finish === "fence" ? 0 : 0.85);
  }

  // 2b. All pitched/sloped campus roofs & eaves (school wings, eaves, shelter, guardhouse, canteen, washrooms, bike sheds)
  for (const r of campusRoofs()) {
    const q = roofQuaternion(r.yaw, r.tilt, r.roll);
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(r.w / 2, r.h / 2, r.d / 2)
        .setTranslation(r.x, r.y, r.z)
        .setRotation(q)
        .setFriction(0.9)
        .setCollisionGroups(worldGroups),
      ground,
    );
  }

  // Flagpole curved side planter beds: 2 clean boxes instead of 32 tiny sliced boxes (30 fewer colliders!)
  for (const side of [-1, 1]) {
    addFixedBox(world, ground, flagBase.x + side * 2.25, 0.24, flagBase.z, 2.0, 0.48, 3.3);
  }

  // 3. Solid campus terrain hills, furniture & fittings (trimmed decorative micro-colliders for crisp FPS)
  for (const p of props) {
    const swap = p.turn % 2;
    if (p.kind === "garden") {
      addLawnTrimesh(world, ground, p);
      continue;
    }
    if (
      p.kind === "meadow" ||
      p.kind === "flowers" ||
      p.kind === "sprinkler" ||
      p.kind === "flagBed" ||
      p.kind === "stools" ||
      p.kind === "mentor" ||
      p.kind === "vintageBike"
    ) {
      continue;
    }
    if (p.kind === "cupboard") {
      for (const part of cupboardBody(p)) {
        // Leave clear interior headroom while keeping walls & floor exact so dolls step inside cleanly
        if (part.y > p.h - 0.25 && part.y < p.h - 0.1) continue;
        const py = part.y > p.h - 0.1 ? p.y + p.h + 0.18 : p.y + part.y;
        const pt = point(p, part.x, part.z);
        addFixedBox(world, ground, pt.x, py, pt.z, swap ? part.d : part.w, part.h, swap ? part.w : part.d);
      }
      continue;
    }
    if (p.kind === "goal") {
      for (const side of [-1, 1]) {
        const pt = point(p, side * 2, 0);
        addFixedBox(world, ground, pt.x, p.h / 2, pt.z, 0.12, p.h, p.d);
      }
      const back = point(p, 0, -0.76);
      addFixedBox(world, ground, back.x, p.h / 2, back.z, p.w, p.h, 0.1);
      continue;
    }
    if (p.kind === "bikeRack") {
      for (const x of rackPosts) {
        for (const side of [-1, 1]) {
          const pt = point(p, x, side * 2.58);
          addFixedBox(world, ground, pt.x, 1.4, pt.z, 0.12, 2.8, 0.12);
        }
      }
      // Collapse each 13-bicycle row into one clean bounding collider (cuts > 100 static colliders!)
      const row = bicycleRow(p);
      addFixedBox(world, ground, row.x, 0.54, row.z, swap ? 1.82 : 12.6, 1.08, swap ? 12.6 : 1.82);
      continue;
    }
    if (p.kind === "bench" || p.kind === "readingBench" || p.kind === "chair") {
      // Realistic L-shaped collider: low seat base (0..0.44m) + thin backrest at local -Z,
      // leaving the sitting space above the cushion completely open so dolls fit onto every seat!
      const seatH = 0.44;
      addFixedBox(world, ground, p.x, p.y + seatH / 2, p.z, swap ? p.d : p.w, seatH, swap ? p.w : p.d, propGroups);
      const backH = p.h - seatH;
      if (backH > 0.05) {
        const backThick = 0.11;
        const bp = point(p, 0, -p.d / 2 + backThick / 2);
        addFixedBox(
          world,
          ground,
          bp.x,
          p.y + seatH + backH / 2,
          bp.z,
          swap ? backThick : p.w,
          backH,
          swap ? p.w : backThick,
          propGroups,
        );
      }
      continue;
    }
    if (p.kind === "seat") {
      addFixedBox(world, ground, p.x, p.y + p.h / 2, p.z, swap ? p.d : p.w, p.h, swap ? p.w : p.d, propGroups);
      continue;
    }
    if (
      p.kind === "stoneTable" ||
      p.kind === "readingTable" ||
      p.kind === "conference" ||
      p.kind === "meetingTable" ||
      p.kind === "tea" ||
      p.kind === "teacher" ||
      p.kind === "table"
    ) {
      // Realistic tabletop + pedestal legs with open legroom underneath so knees fit under every table!
      const topH = Math.min(0.14, p.h * 0.25);
      addFixedBox(
        world,
        ground,
        p.x,
        p.y + p.h - topH / 2,
        p.z,
        swap ? p.d : p.w,
        topH,
        swap ? p.w : p.d,
        propGroups,
      );
      const legH = p.h - topH;
      if (legH > 0.05) {
        const alongX = p.w >= p.d;
        const span = alongX ? p.w : p.d;
        const cross = alongX ? p.d : p.w;
        const legAlong = Math.min(0.24, span * 0.16);
        const legCross = Math.min(0.46, cross * 0.54);
        for (const side of [-1, 1]) {
          const offset = side * span * 0.36;
          const lp = alongX ? point(p, offset, 0) : point(p, 0, offset);
          const lw = alongX ? legAlong : legCross;
          const ld = alongX ? legCross : legAlong;
          addFixedBox(world, ground, lp.x, p.y + legH / 2, lp.z, swap ? ld : lw, legH, swap ? lw : ld, propGroups);
        }
      }
      continue;
    }
    addFixedBox(world, ground, p.x, p.y + p.h / 2, p.z, swap ? p.d : p.w, p.h, swap ? p.w : p.d);
  }

  // 4. Kinematic colliders for every swinging/sliding door, openable window shutter, cupboard leaf, and gate
  const panelBodies: PanelBody[] = [];
  for (const panel of panels) {
    if (panel.style === "drawer" || panel.style === "display") continue;
    const thickness = panel.style === "gate" ? 0.12 : 0.08;
    for (const side of leaves(panel)) {
      const pose = panelLeafWorld(panel, side, panel.fraction);
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(pose.x, pose.y, pose.z)
          .setRotation(qYaw(pose.yaw)),
      );
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(Math.max(0.05, pose.w / 2), Math.max(0.05, panel.height / 2), thickness / 2)
          .setFriction(0.5)
          .setCollisionGroups(worldGroups),
        body,
      );
      panelBodies.push({ panel, side, body, lastFraction: panel.fraction });
    }
  }

  // 5. Kinematic collider for Cô Giáo cycling around the schoolyard (matched to 1.0x scale)
  const teacherBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(-11.5, 0.85, 5.2),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.36, 0.85, 0.96).setFriction(0.5).setCollisionGroups(worldGroups),
    teacherBody,
  );

  return { world, panelBodies, teacherBody };
}

/** Syncs the cycling teacher's kinematic Rapier collider to her live courtyard position & heading. */
export function syncTeacherBody(body: RigidBody, pose: { x: number; y: number; z: number; yaw: number }) {
  body.setNextKinematicTranslation(v3(pose.x, pose.y + 0.85, pose.z));
  body.setNextKinematicRotation(qYaw(pose.yaw));
}

/** Syncs any moving door / window shutter / cupboard leaf to its kinematic Rapier rigid body. */
export function syncSchoolPanels(panelBodies: PanelBody[]) {
  for (const item of panelBodies) {
    if (Math.abs(item.panel.fraction - item.lastFraction) < 1e-4) continue;
    item.lastFraction = item.panel.fraction;
    const pose = panelLeafWorld(item.panel, item.side, item.panel.fraction);
    item.body.setNextKinematicTranslation(v3(pose.x, pose.y, pose.z));
    item.body.setNextKinematicRotation(qYaw(pose.yaw));
  }
}
