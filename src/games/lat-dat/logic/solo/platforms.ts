import { add, forward, qMul, qRoll, qYaw, rotate, scale, sub, v3 } from "../math";
import type { RigidBody } from "../physics";
import type { Piece } from "./maps/arena";
import type { Round } from "./round";

export type Bridge = { body: RigidBody; piece: Piece };

export function moveBridges(bridges: Bridge[], time: number) {
  for (const { piece: p, body } of bridges) {
    const phase = time * 1.8 + p.yaw;
    const turn = qYaw(p.yaw);
    body.setNextKinematicTranslation(
      add(v3(...p.at), rotate(turn, v3(0.21 * Math.sin(phase), 0.04 * Math.sin(phase * 2), 0))),
    );
    body.setNextKinematicRotation(qMul(turn, qRoll(0.12 * Math.sin(phase + 0.45))));
  }
}

export function jumpPads(r: Round, pads: Piece[]) {
  for (const f of r.fighters) {
    if (f.out || !f.pilot.grounded || r.seconds - f.pilot.lastJump < 0.6) continue;
    const pelvis = f.doll.part("pelvis");
    for (const pad of pads) {
      const d = rotate(qYaw(-pad.yaw), sub(pelvis.translation(), v3(...pad.at)));
      if (Math.abs(d.x) > pad.size[0] / 2 || Math.abs(d.z) > pad.size[2] / 2 || d.y < 0.2 || d.y > 1.3) continue;
      const target = scale(forward(pad.yaw), pad.launchSpeed ?? 8.25);
      target.y = pad.launchY ?? 6.2;
      const change = sub(target, pelvis.linvel());
      for (const b of f.doll.bodies) b.applyImpulse(scale(change, b.mass()), true);
      f.pilot.lastJump = r.seconds;
      f.pilot.grounded = false;
      break;
    }
  }
}
