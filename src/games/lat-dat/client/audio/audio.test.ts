import { describe, expect, it, vi } from "vitest";
import { defaultLook } from "../../logic/look";
import type { SoloView } from "../../logic/solo/snapshot";
import { createBgm } from "./bgm";
import { DEFAULT_LEVELS, readAudioLevels, saveAudioLevels, subscribeAudioLevels, toggleMute } from "./settings";
import { createSfx, type SfxBank } from "./sfx";
import { createSoloAudioDriver, type LocalAudioInput } from "./solo-audio-driver";
import { createTrainAmbience, fireIntensity, locoProximity, type TrainAmbience } from "./train-ambience";
import { ENGINE_Z, STORE_Z } from "../../logic/solo/maps/train";

const idleInput: LocalAudioInput = {
  moving: false,
  sprint: false,
  crouch: false,
  jump: false,
  left: false,
  right: false,
};

function makePackedBody(x = 0, y = 0.7, z = 0) {
  return [Math.round(x * 100), Math.round(y * 100), Math.round(z * 100), 3];
}

function baseView(patch: Partial<SoloView> = {}): SoloView {
  return {
    map: "sky-ruins",
    revision: 1,
    tick: 1,
    round: 1,
    number: 1,
    phase: "countdown",
    winner: "",
    remaining: 3,
    seconds: 0,
    scores: [
      { id: "p1", name: "An", wins: 0, kills: 0, deaths: 0, ready: true, away: false, look: defaultLook(0) },
      { id: "p2", name: "Bình", wins: 0, kills: 0, deaths: 0, ready: true, away: false, look: defaultLook(1) },
    ],
    maxHp: 100,
    target: 3,
    racks: [0, 1],
    sealed: [0, 1],
    hits: [],
    bridges: [],
    weapons: [{ id: 10, kind: "longsword", b: makePackedBody(0, 1, 0), owner: "" }],
    fighters: [
      { id: "p1", yaw: 0, hp: 100, out: null, ack: 1, stunned: false, left: undefined, right: undefined, next: undefined, b: makePackedBody(0, 0.7, 0) },
      { id: "p2", yaw: 0, hp: 100, out: null, ack: 1, stunned: false, left: undefined, right: undefined, next: undefined, b: makePackedBody(2, 0.7, 0) },
    ],
    ...patch,
  };
}

describe("lat-dat audio settings", () => {
  it("clamps levels, notifies subscribers, and toggles mute cleanly", () => {
    const spy = vi.fn();
    const unsub = subscribeAudioLevels(spy);
    try {
      expect(readAudioLevels()).toEqual(DEFAULT_LEVELS);
      const saved = saveAudioLevels({ music: 150, effects: -12 });
      expect(saved).toEqual({ music: 100, effects: 0 });
      expect(spy).toHaveBeenLastCalledWith({ music: 100, effects: 0 });

      const muted = toggleMute({ music: 60, effects: 80 });
      expect(muted).toEqual({ music: 0, effects: 0 });

      const restored = toggleMute(muted);
      expect(restored).toEqual({ music: 60, effects: 80 });
    } finally {
      unsub();
    }
  });
});

describe("lat-dat solo audio driver", () => {
  it("plays the final quarry blast once across simultaneous explosions and repeated podium snapshots", () => {
    const sfx = createSfx(() => null);
    const blast = vi.spyOn(sfx, "bombBlast");
    const ko = vi.spyOn(sfx, "ko");
    const driver = createSoloAudioDriver(sfx, "p1");
    const view = baseView({
      map: "bomb-tag", phase: "fight", maxHp: 0, seconds: 10,
      bombTag: { blasts: [], bombs: [], duration: 10, count: 2, wave: 1, half: 21, maxHalf: 21, shrinking: false, awards: [] },
    });
    driver.update(view, idleInput, 1 / 60, 10);
    view.phase = "result";
    view.fighters[1].out = { by: "p1", cause: "bomb", weapon: "" };
    for (const id of [1, 2]) view.bombTag!.blasts.push({ id, victim: "p" + id, at: [id * 3, 1, 0], time: 10 });
    driver.update(view, idleInput, 1 / 60, 10.01);
    driver.update(view, idleInput, 1 / 60, 10.02);
    expect(blast).toHaveBeenCalledTimes(1);
    expect(ko).not.toHaveBeenCalled();
  });

  it("triggers countdown, GO, pickup, glass shatter, hits, explosions, KO, coal score, and round victory", () => {
    const sfx: SfxBank = {
      unlock: vi.fn(),
      setAmbience: vi.fn(),
      step: vi.fn(),
      jump: vi.fn(),
      land: vi.fn(),
      grab: vi.fn(),
      escape: vi.fn(),
      pickup: vi.fn(),
      swing: vi.fn(),
      throwItem: vi.fn(),
      glassBreak: vi.fn(),
      hit: vi.fn(),
      thud: vi.fn(),
      explosion: vi.fn(),
      stun: vi.fn(),
      countdown: vi.fn(),
      go: vi.fn(),
      ko: vi.fn(),
      coalScore: vi.fn(),
      roundWin: vi.fn(),
      matchWin: vi.fn(),
      uiClick: vi.fn(),
      uiPop: vi.fn(),
      preloadQuarry: vi.fn(),
      bombBlast: vi.fn(),
      bombTick: vi.fn(),
      bombPass: vi.fn(),
      uiShuffle: vi.fn(),
      uvToggle: vi.fn(),
      paintPaste: vi.fn(),
      fakeAlert: vi.fn(),
      jailClang: vi.fn(),
      keySteal: vi.fn(),
      exitOpen: vi.fn(),
      dispose: vi.fn(),
    };

    const driver = createSoloAudioDriver(sfx, "p1");

    // Countdown 3 -> 2 -> 1 -> GO
    driver.update(baseView({ phase: "countdown", remaining: 3 }), idleInput, 1 / 60, 1);
    driver.update(baseView({ phase: "countdown", remaining: 2 }), idleInput, 1 / 60, 2);
    driver.update(baseView({ phase: "countdown", remaining: 1 }), idleInput, 1 / 60, 3);
    driver.update(baseView({ phase: "fight", remaining: 0 }), idleInput, 1 / 60, 4);
    expect(sfx.countdown).toHaveBeenCalledTimes(3);
    expect(sfx.go).toHaveBeenCalledTimes(1);

    // Jump + weapon pickup + glass shatter + weapon swing + melee hit + explosion
    const armedFight = baseView({
      phase: "fight",
      sealed: [1], // one glass case shattered!
      weapons: [{ id: 10, kind: "longsword", b: makePackedBody(2, 1, 0), owner: "p1" }],
      fighters: [
        { id: "p1", yaw: 0, hp: 100, out: null, ack: 2, stunned: true, left: 10, right: undefined, next: 10, b: makePackedBody(0, 0.7, 0) },
        { id: "p2", yaw: 0, hp: 60, out: null, ack: 2, stunned: false, left: undefined, right: undefined, next: undefined, b: makePackedBody(2, 0.7, 0) },
      ],
      hits: [
        { key: 1, time: 4.1, target: "p2", amount: 22, kick: 4.5, point: { x: 2, y: 1, z: 0 } },
        { key: 2, time: 4.2, target: "p2", amount: 30, kick: 12, blast: 6.5, point: { x: 2, y: 1, z: 0 } },
      ],
    });
    driver.update(armedFight, { ...idleInput, jump: true }, 1 / 60, 4.2);
    expect(sfx.jump).toHaveBeenCalledTimes(1);
    expect(sfx.pickup).toHaveBeenCalledWith("longsword");
    expect(sfx.glassBreak).toHaveBeenCalledTimes(1);
    expect(sfx.stun).toHaveBeenCalledTimes(1);
    expect(sfx.hit).toHaveBeenCalledWith("longsword", 4.5, expect.any(Number));
    expect(sfx.explosion).toHaveBeenCalledWith(6.5, expect.any(Number));

    // Throw + escape
    driver.onThrow(armedFight);
    driver.onEscape();
    expect(sfx.throwItem).toHaveBeenCalledWith("longsword");
    expect(sfx.escape).toHaveBeenCalledTimes(1);

    // KO + Coal score + Round win + Match win
    driver.update(
      baseView({
        phase: "result",
        winner: "p1",
        delivery: { id: "p1", time: 5 },
        fighters: [
          { id: "p1", yaw: 0, hp: 100, out: null, ack: 3, stunned: false, left: undefined, right: undefined, next: undefined, b: makePackedBody(0, 0.7, 0) },
          { id: "p2", yaw: 0, hp: 0, out: { by: "p1", cause: "fall", weapon: "" }, ack: 3, stunned: false, left: undefined, right: undefined, next: undefined, b: [] },
        ],
      }),
      idleInput,
      1 / 60,
      5,
    );
    expect(sfx.ko).toHaveBeenCalledWith(false);
    expect(sfx.coalScore).toHaveBeenCalledTimes(1);
    expect(sfx.roundWin).toHaveBeenCalledWith(true);

    driver.update(baseView({ phase: "done", winner: "p1" }), idleInput, 1 / 60, 6);
    expect(sfx.matchWin).toHaveBeenCalledWith(true);
  });
});

describe("lat-dat train & furnace fire audio", () => {
  it("scales furnace fire smoothly louder near the firebox and silent at the rear coal tender", () => {
    const atMouth = fireIntensity({ x: 0, y: 1, z: ENGINE_Z });
    const midEngineCar = fireIntensity({ x: 0, y: 1, z: ENGINE_Z - 5 });
    const centerCar = fireIntensity({ x: 0, y: 1, z: 0 });
    const coalCar = fireIntensity({ x: 0, y: 1, z: STORE_Z });

    expect(atMouth).toBe(1);
    expect(midEngineCar).toBeGreaterThan(0.25);
    expect(midEngineCar).toBeLessThan(0.75);
    expect(centerCar).toBeGreaterThan(0);
    expect(centerCar).toBeLessThan(midEngineCar);
    expect(coalCar).toBe(0);
    expect(fireIntensity(null)).toBe(0);

    expect(locoProximity({ x: 0, y: 1, z: ENGINE_Z })).toBeGreaterThan(locoProximity({ x: 0, y: 1, z: STORE_Z }));
  });

  it("drives train ambience, departure whistle, coal fire flare, and arrival brake hiss on coal-express", () => {
    const sfx: SfxBank = {
      unlock: vi.fn(),
      setAmbience: vi.fn(),
      step: vi.fn(),
      jump: vi.fn(),
      land: vi.fn(),
      grab: vi.fn(),
      escape: vi.fn(),
      pickup: vi.fn(),
      swing: vi.fn(),
      throwItem: vi.fn(),
      glassBreak: vi.fn(),
      hit: vi.fn(),
      thud: vi.fn(),
      explosion: vi.fn(),
      stun: vi.fn(),
      countdown: vi.fn(),
      go: vi.fn(),
      ko: vi.fn(),
      coalScore: vi.fn(),
      roundWin: vi.fn(),
      matchWin: vi.fn(),
      uiClick: vi.fn(),
      uiPop: vi.fn(),
      preloadQuarry: vi.fn(),
      bombBlast: vi.fn(),
      bombTick: vi.fn(),
      bombPass: vi.fn(),
      uiShuffle: vi.fn(),
      uvToggle: vi.fn(),
      paintPaste: vi.fn(),
      fakeAlert: vi.fn(),
      jailClang: vi.fn(),
      keySteal: vi.fn(),
      exitOpen: vi.fn(),
      dispose: vi.fn(),
    };
    const train: TrainAmbience = {
      update: vi.fn(),
      tick: vi.fn(),
      whistle: vi.fn(),
      flare: vi.fn(),
      brakeHiss: vi.fn(),
      silence: vi.fn(),
      dispose: vi.fn(),
    };
    const driver = createSoloAudioDriver(sfx, "p1", train);

    driver.update(baseView({ map: "coal-express", phase: "countdown", remaining: 1 }), idleInput, 1 / 60, 1);
    expect(train.update).toHaveBeenLastCalledWith(
      1 / 60,
      expect.objectContaining({ active: true, moving: false, listener: expect.objectContaining({ z: 0 }) }),
    );

    driver.update(
      baseView({
        map: "coal-express",
        phase: "fight",
        remaining: 0,
        fighters: [
          { id: "p1", yaw: 0, hp: 100, out: null, ack: 2, stunned: false, left: undefined, right: undefined, next: undefined, b: makePackedBody(0, 0.7, ENGINE_Z - 1) },
        ],
      }),
      idleInput,
      1 / 60,
      2,
    );
    expect(train.whistle).toHaveBeenCalledTimes(1);
    expect(train.update).toHaveBeenLastCalledWith(
      1 / 60,
      expect.objectContaining({ active: true, moving: true, listener: expect.objectContaining({ z: ENGINE_Z - 1 }) }),
    );

    driver.update(
      baseView({ map: "coal-express", phase: "fight", delivery: { id: "p1", time: 3 } }),
      idleInput,
      1 / 60,
      3,
    );
    expect(train.flare).toHaveBeenCalledTimes(1);

    driver.update(baseView({ map: "coal-express", phase: "done", winner: "p1" }), idleInput, 1 / 60, 4);
    expect(train.brakeHiss).toHaveBeenCalledTimes(1);
    expect(train.update).toHaveBeenLastCalledWith(1 / 60, expect.objectContaining({ active: true, moving: false }));
  });

  it("synthesizes continuous rail roll, steam chugs, rail clacks, and distance-scaled fire gains", () => {
    let bufferSources = 0;
    let oscillators = 0;
    const gainTargets: number[] = [];
    const fakeParam = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn((v: number) => gainTargets.push(v)),
    });
    const fakeNode = () => {
      const n = { connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      n.connect.mockImplementation((target: unknown) => target);
      return n;
    };
    const ctx = {
      sampleRate: 44100,
      currentTime: 0,
      createBuffer: (_ch: number, len: number) => {
        const buf = new Float32Array(len);
        return { getChannelData: () => buf };
      },
      createBufferSource: () => {
        bufferSources++;
        return { ...fakeNode(), buffer: null, loop: false };
      },
      createOscillator: () => {
        oscillators++;
        return { ...fakeNode(), type: "sine", frequency: fakeParam() };
      },
      createBiquadFilter: () => ({ ...fakeNode(), type: "lowpass", frequency: fakeParam(), Q: fakeParam() }),
      createGain: () => ({ ...fakeNode(), gain: fakeParam() }),
    } as unknown as AudioContext;
    const out = fakeNode() as unknown as AudioNode;

    const train = createTrainAmbience(() => ({ ctx, out }));
    // Simulate 1.2s of moving train right near the firebox: triggers loops + chugs + double-axle clacks + fire crackles.
    for (let i = 0; i < 24; i++) {
      train.update(0.05, { active: true, moving: true, listener: { x: 0, y: 1, z: ENGINE_Z } });
    }
    // 4 continuous noise loops + multiple steam chugs, rail clacks, and fire crackles.
    expect(bufferSources).toBeGreaterThanOrEqual(12);
    expect(oscillators).toBeGreaterThanOrEqual(10);
    // Rail low/mid running gains + full fire gains were ramped smoothly above audible floor.
    expect(gainTargets).toContain(0.24);
    expect(gainTargets).toContain(0.14);

    train.dispose();
  });
});

describe("lat-dat audio synthesizers SSR safety", () => {
  it("runs cleanly without AudioContext in Node/SSR", () => {
    const sfx = createSfx();
    const bgm = createBgm(() => null, () => null);
    const train = createTrainAmbience(() => null);
    expect(() => {
      bgm.setTrack("lobby");
      bgm.setTrack("sky-ruins");
      bgm.setTrack("coal-express");
      bgm.setTrack("museum-heist");
      bgm.tick();
      train.update(1 / 60, { active: true, moving: true, listener: { x: 0, y: 1, z: ENGINE_Z } });
      train.tick();
      train.whistle();
      train.flare();
      train.brakeHiss();
      train.silence();
      sfx.jump();
      sfx.pickup("spear");
      sfx.hit("pan", 8);
      sfx.explosion(6);
      sfx.glassBreak();
      sfx.roundWin(true);
      sfx.matchWin(false);
      sfx.uiShuffle();
      sfx.uvToggle(true);
      sfx.paintPaste();
      sfx.fakeAlert();
      sfx.jailClang();
      sfx.keySteal();
      sfx.exitOpen();
      train.dispose();
      bgm.dispose();
      sfx.dispose();
    }).not.toThrow();
  });
});
