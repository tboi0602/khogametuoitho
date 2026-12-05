import { describe, expect, it } from "vitest";
import { keyboardInput, mouseInput } from "./controls";
import { tankMazeRules } from "./rules";

describe("AZ controls", () => {
  it("maps ESDF/Q and arrows/M without conflicting keyboard actions", () => {
    const p1 = keyboardInput(new Set(["KeyE", "KeyF", "KeyQ"]), 0, 1, true);
    expect(p1).toMatchObject({ forward: true, backward: false, turnLeft: false, turnRight: true, fire: true });
    const p2 = keyboardInput(new Set(["ArrowDown", "ArrowLeft", "KeyM"]), 1, 2, true);
    expect(p2).toMatchObject({ forward: false, backward: true, turnLeft: true, turnRight: false, fire: true });
    expect(keyboardInput(new Set(["KeyD"]), 0, 3, true)).toMatchObject({ backward: true, turnRight: false });
    expect(keyboardInput(new Set(["KeyD"]), 0, 3, false)).toMatchObject({ backward: false, turnRight: true });
  });

  it("steers the mouse tank toward the cursor and stops at its destination", () => {
    const state = tankMazeRules.create({ matchId: "mouse", players: [{ id: "a", name: "A", seat: 0 }, { id: "b", name: "B", seat: 1 }], settings: { seed: 1, roundSeconds: 90 }, random: Math.random });
    const tank = { ...state.tanks[0], x: 100, y: 100, angle: 0 };
    expect(mouseInput(tank, { x: 200, y: 100 }, true, 1)).toMatchObject({ forward: true, turnLeft: false, turnRight: false, fire: true });
    expect(mouseInput(tank, { x: 100, y: 200 }, false, 2)).toMatchObject({ forward: false, turnRight: true });
    expect(mouseInput(tank, { x: 100, y: 100 }, false, 3)).toMatchObject({ forward: false, turnLeft: false, turnRight: false });
    expect(mouseInput(tank, null, false, 4)).toMatchObject({ forward: false, fire: false });
  });
});
