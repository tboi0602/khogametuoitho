import { limit } from "../../logic/forest";

// Local only. Spectating must not send movement to a removed actor.
export function spectatorCamera() {
  let position: { x: number; y: number; z: number } | undefined;
  return (
    actor: { x: number; z: number; alive: boolean },
    keys: Set<string>,
    yaw: number,
    pitch: number,
    dt: number,
    edge = limit,
  ) => {
    if (actor.alive) {
      position = undefined;
      return;
    }
    position ??= { x: actor.x, y: 1.8, z: actor.z };
    const forward =
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
      Number(keys.has("KeyS") || keys.has("ArrowDown"));
    const side = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
    const rise = Number(keys.has("Space")) - Number(keys.has("KeyC"));
    const step =
      (dt * (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 13 : 6)) /
      Math.max(1, Math.hypot(forward, side, rise));
    const bound = (n: number) => Math.max(-edge, Math.min(edge, n));
    position.x = bound(
      position.x +
        step *
          (forward * Math.sin(yaw) * Math.cos(pitch) + side * Math.cos(yaw)),
    );
    position.z = bound(
      position.z +
        step *
          (-forward * Math.cos(yaw) * Math.cos(pitch) + side * Math.sin(yaw)),
    );
    position.y = Math.max(
      0.35,
      Math.min(15, position.y + step * (rise + forward * Math.sin(pitch))),
    );
    return position;
  };
}
