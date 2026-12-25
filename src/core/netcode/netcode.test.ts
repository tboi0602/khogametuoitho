import { describe, expect, it } from "vitest";
import { createPredictor } from "./predictor";
import { createSendGate } from "./send-gate";
import { createSnapshotBuffer } from "./snapshot-buffer";

type Body = { x: number };
const FRAME = 1000 / 60;
const SPEED = 3; // units a second

/**
 * One guest walking on a host `oneWay` milliseconds away. The host only ever
 * sees the keys; the guest only ever sees the host's published states.
 */
function play({ oneWay = 100, wall = Infinity, predict = true } = {}) {
  const host: Body = { x: 0 };
  const predictor = createPredictor<Body>({ axes: ["x"], snap: 1.5 });
  const toHost: Array<{ at: number; held: boolean }> = [];
  const toGuest: Array<{ at: number; state: Readonly<Body> }> = [];
  let hostHeld = false, latest: Readonly<Body> = Object.freeze({ x: 0 });
  const shown: number[] = [], truth: number[] = [];
  for (let frame = 0; frame < 300; frame++) {
    const now = frame * FRAME;
    const held = frame >= 30 && frame < 150;
    toHost.push({ at: now + oneWay, held });
    while (toHost.length && toHost[0].at <= now) hostHeld = toHost.shift()!.held;
    if (hostHeld) host.x = Math.min(wall, host.x + SPEED * FRAME / 1000);
    // Frozen: prediction must never write into what the host sent.
    if (frame % 3 === 0) toGuest.push({ at: now + oneWay, state: Object.freeze({ ...host }) });
    while (toGuest.length && toGuest[0].at <= now) {
      latest = toGuest.shift()!.state;
      predictor.correct(latest, oneWay * 2 / 1000 + 0.04);
    }
    predictor.step(latest, FRAME / 1000, (body, dt) => { if (held) body.x += SPEED * dt; });
    shown.push(predict ? predictor.view(latest).x : latest.x);
    truth.push(host.x);
  }
  const steps = shown.slice(1).map((x, i) => x - shown[i]);
  return { shown, truth, steps, firstMove: shown.findIndex((x) => x > 0.001) };
}

describe("shared prediction", () => {
  it("shows the guest's own move on the frame the key goes down", () => {
    expect(play().firstMove).toBe(30);
    expect(play({ predict: false }).firstMove).toBeGreaterThan(40);
  });
  it("walks without jumps and ends where the host says", () => {
    const { shown, truth, steps } = play();
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan((SPEED / 60) * 1.6);
    expect(shown.at(-1)).toBeCloseTo(truth.at(-1)!, 2);
  });
  it("eases back without a jump when the host was blocked and the guest was not", () => {
    const { shown, truth, steps } = play({ wall: 2 });
    expect(shown.at(-1)).toBeCloseTo(truth.at(-1)!, 2);
    expect(truth.at(-1)).toBe(2);
    expect(Math.min(...steps)).toBeGreaterThan(-0.2);
  });
  it("takes the host position at once after a teleport", () => {
    const predictor = createPredictor<Body>({ axes: ["x"], snap: 1.5 });
    predictor.step({ x: 0 }, 0.016, () => {});
    predictor.correct({ x: 20 }, 0.1);
    expect(predictor.view({ x: 20 }).x).toBe(20);
  });
});

describe("shared interpolation", () => {
  it("draws the others moving forward evenly through jitter and lost packets", () => {
    const buffer = createSnapshotBuffer<Body>({ blend: (a, b, t) => ({ x: a.x + (b.x - a.x) * t }) });
    const packets = Array.from({ length: 100 }, (_, i) => ({ sent: i * 50, at: i * 50 + 80 + ((i * 37) % 30), x: i }))
      .filter((_, i) => i % 9 !== 4);
    const drawn: number[] = [];
    for (let now = 0; now < 4800; now += FRAME) {
      while (packets.length && packets[0].at <= now) {
        const packet = packets.shift()!;
        buffer.push({ x: packet.x }, now, packet.sent);
      }
      const view = buffer.sample(now);
      if (view) drawn.push(view.x);
    }
    const steps = drawn.slice(60).map((x, i, all) => i ? x - all[i - 1] : 0);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(-0.001);
    expect(Math.max(...steps)).toBeLessThan(1);
    expect(buffer.delay()).toBeLessThanOrEqual(150);
  });
});

describe("shared interpolation after the host pauses", () => {
  /** The host sends its own clock every 50 ms, then stops or is held up at the fifth second. */
  function watch(pause: number, hiccup = 0) {
    const buffer = createSnapshotBuffer<Body>({
      blend: (a, b, t) => ({ x: a.x + (b.x - a.x) * t }), margin: 10, minDelay: 40, maxDelay: 140,
    });
    const silent = pause || hiccup;
    let sent = 0, last = -1;
    const moved: boolean[] = [], steps: number[] = [];
    const push = (now: number) => { sent += 50; buffer.push({ x: sent }, now, sent); };
    for (let frame = 0; frame < 900; frame++) {
      const now = frame * FRAME;
      if (frame % 3 === 0 && (now < 5000 || now >= 5000 + silent)) {
        // A paused host made no states; a hiccup held them back and releases them together.
        if (hiccup) while (sent <= now) push(now);
        else push(now);
      }
      const view = buffer.sample(now);
      if (view && now > 5000 + silent + 3000) { moved.push(view.x > last); steps.push(view.x - last); }
      if (view) last = view.x;
    }
    return { share: moved.filter(Boolean).length / moved.length, back: Math.min(...steps) };
  }

  for (const pause of [1000, 5000]) it(`moves smoothly again after a ${pause} ms stop of the host clock`, () => {
    const { share, back } = watch(pause);
    expect(share).toBeGreaterThan(0.95);
    expect(back).toBeGreaterThanOrEqual(0);
  });
  it("recovers after the network holds packets back and releases them together", () => {
    const { share, back } = watch(0, 800);
    expect(share).toBeGreaterThan(0.95);
    expect(back).toBeGreaterThanOrEqual(0);
  });
});

describe("shared input sending", () => {
  it("sends a key change at once, throttles aim and repeats now and then", () => {
    type Input = { key: boolean; aim: number };
    const due = createSendGate<Input>({ urgent: (a, b) => a.key !== b.key, changed: (a, b) => a.aim !== b.aim });
    expect(due({ key: false, aim: 0 }, 0)).toBe(true);
    expect(due({ key: true, aim: 0 }, 1)).toBe(true);
    expect(due({ key: true, aim: 1 }, 10)).toBe(false);
    expect(due({ key: true, aim: 1 }, 40)).toBe(true);
    expect(due({ key: true, aim: 1 }, 100)).toBe(false);
    expect(due({ key: true, aim: 1 }, 161)).toBe(true);
  });
});
