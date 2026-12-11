import { describe, expect, it } from "vitest";
import { changeKeyBinding, DEFAULT_KEY_BINDINGS, keyboardInput, mouseInput, parseKeyBindings, schemeInput } from "./controls";
import { tankMazeRules } from "../logic/rules";

describe("AZ controls", () => {
  it("maps WASD/Space and arrows/Enter without conflicting keyboard actions", () => {
    const keys = new Set(["KeyW", "KeyD", "Space", "ArrowDown", "ArrowLeft"]);
    expect(keyboardInput(keys, "wasd", 1)).toMatchObject({ forward: true, backward: false, turnLeft: false, turnRight: true, fire: true });
    expect(keyboardInput(keys, "arrows", 2)).toMatchObject({ forward: false, backward: true, turnLeft: true, turnRight: false, fire: false });
    expect(keyboardInput(new Set(["Enter"]), "arrows", 3).fire).toBe(true);
    expect(schemeInput("mouse", new Set(["Space", "Mouse0"]), undefined, null, 4)).toMatchObject({ forward: false, fire: false });
  });

  it("steers the mouse tank toward the cursor and stops at its destination", () => {
    const state = tankMazeRules.create({ matchId: "mouse", players: [{ id: "a", name: "A", seat: 0 }, { id: "b", name: "B", seat: 1 }], settings: { seed: 1, roundSeconds: 90 }, random: Math.random });
    const tank = { ...state.tanks[0], x: 100, y: 100, angle: 0 };
    expect(mouseInput(tank, { x: 200, y: 100 }, true, 1)).toMatchObject({ forward: true, turnLeft: false, turnRight: false, fire: true });
    expect(mouseInput(tank, { x: 100, y: 200 }, false, 2)).toMatchObject({ forward: false, turnRight: true });
    expect(mouseInput(tank, { x: 100, y: 100 }, false, 3)).toMatchObject({ forward: false, turnLeft: false, turnRight: false });
    expect(mouseInput(tank, null, false, 4)).toMatchObject({ forward: false, fire: false });
  });

  it("applies a saved key override and rejects conflicts between local profiles", () => {
    const change = changeKeyBinding(DEFAULT_KEY_BINDINGS, "wasd", "fire", "KeyJ");
    expect(change.bindings).toBeDefined();
    const saved = parseKeyBindings(JSON.parse(JSON.stringify(change.bindings)));
    expect(keyboardInput(new Set(["KeyJ"]), "wasd", 1, saved).fire).toBe(true);
    expect(keyboardInput(new Set(["Space"]), "wasd", 2, saved).fire).toBe(false);
    expect(changeKeyBinding(saved, "arrows", "skill", "KeyJ").error).toContain("đã được dùng");
    expect(changeKeyBinding(saved, "wasd", "fire", "Escape").error).toBeDefined();
  });
});
