import * as T from "three";
import { shapes } from "../../shapes";

// Keep the forearms anchored below the frame. The wrists lag behind the swing.
export function escapeHands() {
  const group = new T.Group();
  const hands = [-1, 1].map((side) => {
    const sleeve = shapes(),
      glove = shapes();
    sleeve.rod(
      0x566033,
      [side * 0.17, -0.32, 0.23],
      [side * 0.065, -0.12, 0.075],
      0.115,
      0.078,
    );
    sleeve.rod(
      0xf1cc96,
      [side * 0.073, -0.135, 0.085],
      [side * 0.052, -0.098, 0.06],
      0.082,
      0.08,
    );
    sleeve.rod(0xe6a46b, [side * 0.052, -0.098, 0.06], [0, 0, 0], 0.069, 0.053);
    sleeve.rod(
      0x392439,
      [side * 0.021, -0.04, 0.022],
      [0, 0.012, 0],
      0.063,
      0.057,
    );
    const arm = sleeve.mesh();
    glove.gem(0x392c40, 0, 0.047, -0.018, 0.139, 0.152, 0.093);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.03,
        y = 0.177 - 0.014 * Math.abs(i - 1);
      glove.rod(
        0x493549,
        [x, 0.079, -0.024],
        [x * 1.38, y - 0.03, -0.046],
        0.018,
        0.016,
      );
      glove.rod(
        0x2e2238,
        [x * 1.38, y - 0.03, -0.046],
        [x * 1.45, y, -0.075],
        0.016,
        0.012,
      );
    }
    glove.rod(
      0x463345,
      [-side * 0.045, 0.026, -0.01],
      [-side * 0.093, 0.082, -0.046],
      0.026,
      0.018,
    );
    const palm = glove.mesh();
    arm.add(palm);
    group.add(arm);
    return { arm, palm, side };
  });
  let sprint = 0,
    raise = 0;
  return {
    group,
    animate(
      dt: number,
      t: number,
      phase: number,
      gait: number,
      running: boolean,
      aspect: number,
      seated = 0,
    ) {
      const blend = 1 - Math.exp(-dt * 9);
      sprint += (Number(running) * gait - sprint) * blend;
      raise += (1 - raise) * blend;
      const width = Math.min(1, aspect);
      for (const { arm, palm, side } of hands) {
        const swing = side * Math.sin(phase) * (0.55 * gait + 0.45 * sprint);
        const lag = side * Math.sin(phase - 0.62) * gait;
        arm.scale.setScalar(Math.min(1, 0.56 + 0.44 * aspect));
        arm.position.set(
          side * width * (0.336 - 0.059 * swing - 0.075 * seated),
          -0.367 +
            0.032 * seated +
            0.009 * Math.sin((3.8 - 1.36 * seated) * t) +
            0.057 * gait +
            0.078 * swing -
            0.31 * (1 - raise),
          -0.68 - 0.115 * swing,
        );
        arm.rotation.set(
          -0.15 - 0.23 * swing - 0.56 * seated,
          side * 0.23,
          side * (0.27 + 0.32 * swing + 0.24 * seated),
        );
        palm.rotation.set(
          0.11 + 0.42 * lag - 0.38 * seated,
          side * (0.44 + 0.25 * lag),
          side * 0.25 * lag,
        );
      }
    },
  };
}
