import { afterEach, describe, expect, it, vi } from "vitest";
import { detectSounds, soundSnapshot, TankAudio } from "./audio";
import { tankMazeRules } from "../logic/rules";

function makeState() {
  return tankMazeRules.create({
    matchId: "audio", players: [{ id: "p1", name: "P1", seat: 0 }, { id: "p2", name: "P2", seat: 1 }],
    settings: { roundSeconds: 90, seed: 2 }, random: Math.random,
  });
}

describe("game audio events", () => {
  it("plays mine, charge, death ray and detonation cues without twenty shard reports", () => {
    const state = makeState();
    let previous = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    state.mines.push({ id: 40, ownerId: "p1", x: 100, y: 100, age: 0, triggeredBy: null, triggerX: 0, triggerY: 0 });
    let next = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(previous, next)).toEqual(["mine"]);
    previous = next;
    state.tanks[0].charge = 2;
    next = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(previous, next)).toEqual(["charge"]);
    previous = next;
    state.lasers.push({ id: 41, ownerId: "p1", points: [{ x: 100, y: 100 }, { x: 500, y: 100 }], age: 0, kind: "deathray" });
    next = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(previous, next)).toEqual(["deathray"]);
    previous = next;
    state.blasts.push({ id: 42, ownerId: "p1", x: 200, y: 200, age: 0 });
    state.bullets = Array.from({ length: 20 }, (_, id) => ({ id: 50 + id, ownerId: "p1", x: 200, y: 200, vx: 100, vy: 0, age: 0, kind: "frag", fragment: true }));
    next = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(previous, next)).toEqual(["explosion"]);
    expect(detectSounds(next, next)).toEqual([]);
  });
  it("does not replay existing action on initial connection or repeated snapshots", () => {
    const state = makeState();
    const snapshot = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(null, snapshot)).toEqual([]);
    expect(detectSounds(snapshot, snapshot)).toEqual([]);
  });

  it("plays one shotgun report for multiple pellets and detects ricochets", () => {
    const state = makeState();
    const previous = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    state.bullets = [1, 2, 3, 4, 5].map((id) => ({ id, ownerId: "p1", x: 100, y: 100, vx: 230, vy: 0, age: 0, kind: "shotgun" }));
    const fired = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(previous, fired)).toEqual(["shotgun"]);
    state.bullets.forEach((bullet) => { bullet.vx = -230; });
    expect(detectSounds(fired, soundSnapshot(tankMazeRules.getPlayerView(state, "p1")))).toEqual(["bounce"]);
  });

  it("detects pickup and destruction once despite mutable simulation objects", () => {
    const state = makeState();
    const initial = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    state.tanks[0].weapon = "laser"; state.tanks[0].ammo = 2;
    const pickup = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(initial, pickup)).toEqual(["pickup"]);
    state.tanks[1].alive = false;
    state.scores.p1 = 4;
    tankMazeRules.step(state, 1 / 60, 0);
    const finished = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(pickup, finished)).toEqual(["explosion"]);
    expect(detectSounds(finished, finished)).toEqual([]);
  });

  it("plays the next round cue without reporting removed equipment or old bullets", () => {
    const state = makeState();
    const previous = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    state.round += 1;
    expect(detectSounds(previous, soundSnapshot(tankMazeRules.getPlayerView(state, "p1")))).toEqual(["round"]);
  });
});

describe("ambient audio lifecycle", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("runs music only while active, fades the engine on pause, and clears its timer on exit", () => {
    vi.useFakeTimers();
    const parameter = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
    const node = () => ({ gain: parameter(), frequency: parameter(), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() });
    const gains: ReturnType<typeof node>[] = [];
    const oscillators: ReturnType<typeof node>[] = [];
    const close = vi.fn().mockResolvedValue(undefined);
    class FakeContext {
      currentTime = 1;
      sampleRate = 100;
      state = "running";
      destination = {};
      createGain() { const gain = node(); gains.push(gain); return gain; }
      createOscillator() { const oscillator = node(); oscillators.push(oscillator); return oscillator; }
      createBiquadFilter() { return node(); }
      createBuffer() { return { getChannelData: () => new Float32Array(100) }; }
      resume = vi.fn().mockResolvedValue(undefined);
      close = close;
    }
    vi.stubGlobal("AudioContext", FakeContext);
    const audio = new TankAudio();
    audio.unlock();
    expect(oscillators).toHaveLength(1); // Persistent engine, no autoplay music.
    audio.setActive(true);
    audio.setVolume(0);
    expect(gains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 1, .015);
    audio.setMusicVolume(.5);
    expect(gains[1].gain.setTargetAtTime).toHaveBeenLastCalledWith(.036, 1, .04);
    audio.setVolume(.5);
    expect(gains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(.15, 1, .015);
    expect(gains[1].gain.setTargetAtTime).toHaveBeenLastCalledWith(.036, 1, .04);
    vi.advanceTimersByTime(80);
    expect(oscillators.length).toBeGreaterThan(1);
    audio.setMusicEnabled(false);
    expect(gains[1].gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 1, .04);
    const count = oscillators.length;
    vi.advanceTimersByTime(500);
    expect(oscillators).toHaveLength(count);
    const state = makeState();
    audio.observe(tankMazeRules.getPlayerView(state, "p1"), true);
    state.tanks[0].x += 2;
    audio.observe(tankMazeRules.getPlayerView(state, "p1"), true);
    expect(gains[2].gain.setTargetAtTime).toHaveBeenLastCalledWith(.13, 1, .045);
    audio.setActive(false);
    expect(gains[2].gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 1, .025);
    audio.close();
    expect(vi.getTimerCount()).toBe(0);
    expect(close).toHaveBeenCalledOnce();
    expect(oscillators[0].stop).toHaveBeenCalledOnce();
  });
});
