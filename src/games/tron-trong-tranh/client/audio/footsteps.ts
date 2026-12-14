import type { View } from "../../logic/rules";

// The leading leg reaches full extension at each half-integer in gait.ts.
export function footsteps(id: string, play: (key: string) => void) {
  let phase: View["phase"] | undefined,
    previous = 0;
  return (frame: View) => {
    const actor =
      frame.phase === "lobby"
        ? frame.lobby.find((p) => p.id === id)
        : frame.phase === "hide"
          ? frame.dolls.find((d) => d.id === id)
          : frame.phase === "seek" && frame.seeker === id
            ? frame.eye
            : undefined;
    const step = Math.floor((actor?.steps ?? 0) + 0.5);
    if (
      phase === frame.phase &&
      actor &&
      step > previous &&
      (!("ground" in actor) || (actor.ground && !actor.climbing))
    ) {
      play(step % 2 ? "step-1" : "step-2");
    }
    previous = step;
    phase = frame.phase;
  };
}
