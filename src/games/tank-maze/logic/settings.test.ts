import { describe, it, expect } from "vitest";
import { parseRoomRules } from "./settings";
import { tankMazeRules } from "./rules";
const players = ["a", "b"].map((id, seat) => ({ id, name: id, seat }));
function create(extra = {}) {
  return tankMazeRules.create({ matchId: "rules", players, settings: { seed: 2, roundSeconds: 30, ...extra }, random: Math.random });
}
describe("room rules", () => {
  it("normalizes untrusted room configuration", () => {
    expect(parseRoomRules({ roundSeconds: -1, winningScore: "5", weapons: ["homing", "invalid", "homing"] })).toMatchObject({ roundSeconds: 10, winningScore: 0, weapons: ["homing"] });
  });
  it("supports presets and bounded custom speeds", () => {
    expect(parseRoomRules({ speedPreset: "fast" })).toMatchObject({ moveSpeed: 140, turnSpeed: 4 });
    expect(parseRoomRules({ speedPreset: "custom", moveSpeed: 200, turnSpeed: 6, pickupSeconds: 4 })).toMatchObject({ moveSpeed: 200, turnSpeed: 6, pickupSeconds: 4 });
    expect(parseRoomRules({ speedPreset: "custom", moveSpeed: 999, turnSpeed: -1, pickupSeconds: 0 })).toMatchObject({ moveSpeed: 240, turnSpeed: 1, pickupSeconds: .5 });
  });
  it("uses configured turn speed and pickup interval", () => {
    const state = create({ turnSpeed: 5, pickupSeconds: 10 });
    state.maze.walls = [];
    const tank = state.tanks[0];
    tank.angle = 0;
    tankMazeRules.apply(state, tank.playerId, { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: true, fire: false }, 0);
    tankMazeRules.step(state, .1, 100);
    expect(tank.angle).toBeCloseTo(.5);
    expect(state.pickupTimer).toBeCloseTo(9.9);
    expect(state.pickups).toHaveLength(0);
  });
  it.each([2,3])("plays through three local rounds with %i seats and freezes final standings",count=>{
    const roster=Array.from({length:count},(_,seat)=>({id:"p"+seat,name:"P"+seat,seat}));
    const state=tankMazeRules.create({matchId:"local",players:roster,settings:{seed:42,winningScore:3,roundSeconds:30},random:Math.random});
    for(let round=1;round<=3;round++){
      expect(state.tanks).toHaveLength(count);
      for(const tank of state.tanks) tank.alive=tank.playerId==="p0";
      tankMazeRules.step(state,1/60,round*3000);
      expect(state.scores.p0).toBe(round);
      if(round<3){
        expect(state.phase).toBe("round-end");
        tankMazeRules.step(state,2,round*3000+2000);
        expect(state.phase).toBe("playing");
        expect(state.tanks.every(t=>t.alive)).toBe(true);
      }
    }
    expect(state.phase).toBe("finished");
    expect(state.result?.standings.find(p=>p.rank===1)?.playerId).toBe("p0");
    tankMazeRules.step(state,5,15000);
    expect(state.scores.p0).toBe(3);
  });
  it("finishes at the configured target score", () => {
    const state = create({ winningScore: 3 });
    state.scores.a = 2;
    state.tanks[1].alive = false;
    tankMazeRules.step(state, 1 / 60, 0);
    expect(state.phase).toBe("finished");
    expect(state.result?.standings.find((p) => p.playerId === "a")?.rank).toBe(1);
    tankMazeRules.step(state, 5, 5000);
    expect(state.scores.a).toBe(3);
  });
  it("ends timed rounds in a draw without awarding points and resets the timer", () => {
    const state = create({ timedRounds: true });
    tankMazeRules.step(state, 30, 30000);
    expect(state.phase).toBe("round-end");
    expect(state.scores).toEqual({ a: 0, b: 0 });
    tankMazeRules.step(state, 2, 32000);
    expect(state.roundTime).toBe(30);
    expect(state.phase).toBe("playing");
  });
  it("respects disabled weapons and a single selected weapon", () => {
    const none = create({ weapons: [] });
    const homing = create({ weapons: ["homing"] });
    for (let i = 0; i < 120; i++) {
      tankMazeRules.step(none, 1 / 60, i * 16);
      tankMazeRules.step(homing, 1 / 60, i * 16);
    }
    expect(none.pickups).toHaveLength(0);
    expect(homing.pickups.length).toBeGreaterThan(0);
    expect(homing.pickups.every((p) => p.kind === "homing")).toBe(true);
  });
});
