import { describe, expect, it } from "vitest";
import { act, createState, step, type Action } from "../logic/engine";
import { createInputRepeater } from "./input-repeater";
import { DEFAULT_OPTIONS } from "./options";
import { DRILLS } from "../logic/drills";

describe("simultaneous held input and rotation", () => {
  for (const drill of ["t-double", "l-double", "j-double", "z-double"] as const) {
    it(`hold down, rotate, hard drop executes ${drill} through the real input scheduler`, () => {
      const state = createState({ mode: "practice", seed: 5, drill });
      act(state, "start");
      const input = createInputRepeater(DEFAULT_OPTIONS, action => act(state, action), () => state.status === "playing", () => 50);
      input.press("down", 0);
      step(state, .3);
      input.press(DRILLS[drill].rotation, 300);
      input.update(320);
      expect(state.pieces).toBe(0);
      input.press("drop", 330);
      expect(state.lastClear?.lines).toBe(2);
      expect(state.lastClear?.spin?.kind).toBe(drill[0].toUpperCase());
    });
  }
  it("DAS/ARR 0 reaches the wall without a runaway repeat loop", () => {
    const state = createState({ mode: "practice", seed: 1 });act(state,"start");
    const input=createInputRepeater({...DEFAULT_OPTIONS,das:100,arr:0},a=>act(state,a),()=>true,()=>50);
    input.press("left",0);const initial=state.active.x;
    input.update(99);expect(state.active.x).toBe(initial);
    input.update(100);expect(state.active.x).toBeLessThan(initial);
    const atWall=state.active.x;input.update(116);expect(state.active.x).toBe(atWall);
    input.release("left");input.press("right",120);input.update(220);expect(state.active.x).toBeGreaterThan(initial);
  });
  it("finite SDF repeats only at its configured interval; key release and pause stop it", () => {
    const sent:Action[]=[];let playing=true;
    const input=createInputRepeater({...DEFAULT_OPTIONS,sdf:20},a=>sent.push(a),()=>playing,()=>50);
    input.press("down",0);input.update(49);expect(sent).toEqual(["down"]);
    input.update(100);expect(sent).toEqual(["down","down","down"]);
    input.release("down");input.update(200);expect(sent).toHaveLength(3);
    input.press("down",210);playing=false;input.update(260);playing=true;input.update(500);expect(sent).toHaveLength(4);
  });
  it("rotating while a horizontal key is held does not cancel DAS", () => {
    const sent:Action[]=[];
    const input=createInputRepeater({...DEFAULT_OPTIONS,das:100,arr:20},a=>sent.push(a),()=>true,()=>50);
    input.press("left",0);input.press("cw",80);input.update(100);
    expect(sent).toEqual(["left","cw","left"]);
  });
});
