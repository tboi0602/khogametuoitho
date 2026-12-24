import { BODY_STRIDE, packBodies, packRotation } from "./snapshot";
import type { State, View } from "./rules";
import type { Level } from "./levels/cloud-isle";

// Each message is self contained. Parked handles have an immutable pose in the level;
// transmit every loose wing, even one not currently visible to the host.
export function cloudProps(s: State) {
  const loose: number[] = [];
  const moving = s.bodies.props.filter((p, i) => {
    if (!s.level.props[i]?.wing) return true;
    if (!p.body.isDynamic()) return false;
    loose.push(i);
    return true;
  });
  return { loose, props: packBodies(moving.map((p) => p.body)) };
}

export function unpackProps(level: Level, v: View): View {
  if (!level.route || !v.loose) return v;
  const props: number[] = [];
  let offset = 0;
  for (const [i, p] of level.props.entries()) {
    if (p.wing && !v.loose.includes(i)) {
      for (const coord of p.at) props.push(Math.round(Math.fround(coord) * 100));
      props.push(packRotation(0, 0, 0, 1));
    } else {
      for (let k = 0; k < BODY_STRIDE; k++) props.push(v.props[offset++]);
    }
  }
  while (offset < v.props.length) props.push(v.props[offset++]);
  return { ...v, props, loose: undefined };
}
