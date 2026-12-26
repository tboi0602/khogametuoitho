import { ENGINE_Z, FIREBOX } from "../../logic/solo/maps/train";

export type AudioOut = { ctx: AudioContext; out: AudioNode };
export type Vec3 = { x: number; y: number; z: number };

const FIRE_FULL_DIST = 1.6;
const FIRE_MAX_DIST = 22;

/**
 * Smooth `[0, 1]` loudness factor for the locomotive firebox based on player distance:
 * loud right in front of the furnace mouth (`z ≈ 14`), fading smoothly across the cars
 * until silent near the rear coal tender (`z ≈ -12.6`).
 */
export function fireIntensity(pos: Vec3 | null): number {
  if (!pos) return 0;
  const cx = Math.max(-FIREBOX.halfWidth * 0.85, Math.min(FIREBOX.halfWidth * 0.85, pos.x));
  const cy = Math.max(0.3, Math.min(FIREBOX.height * 0.8, pos.y));
  const cz = ENGINE_Z + 0.6;
  const dist = Math.hypot(pos.x - cx, pos.y - cy, pos.z - cz);
  if (dist >= FIRE_MAX_DIST) return 0;
  if (dist <= FIRE_FULL_DIST) return 1;
  const fade = 1 - (dist - FIRE_FULL_DIST) / (FIRE_MAX_DIST - FIRE_FULL_DIST);
  return Math.max(0, Math.min(1, (1 / (1 + ((dist - FIRE_FULL_DIST) / 4.2) ** 1.35)) * fade * fade));
}

/** Gentle `[0.58, 1.0]` proximity boost for steam engine chugs as the player nears the locomotive. */
export function locoProximity(pos: Vec3 | null): number {
  if (!pos) return 0.65;
  const dist = Math.max(0, ENGINE_Z + 4 - pos.z);
  return Math.max(0.58, Math.min(1, 1 - (dist / 36) * 0.42));
}

type NoiseBank = {
  sampleRate: number;
  brown: AudioBuffer;
  pink: AudioBuffer;
  white: AudioBuffer;
};

function createNoiseBank(ctx: AudioContext): NoiseBank {
  const len = Math.floor(ctx.sampleRate * 3);
  const brown = ctx.createBuffer(1, len, ctx.sampleRate);
  const pink = ctx.createBuffer(1, len, ctx.sampleRate);
  const white = ctx.createBuffer(1, len, ctx.sampleRate);
  const bData = brown.getChannelData(0);
  const pData = pink.getChannelData(0);
  const wData = white.getChannelData(0);
  let lastB = 0;
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    wData[i] = w;
    // Smooth brown noise for warm furnace roar & heavy rail rumble.
    lastB = (lastB + 0.022 * w) / 1.022;
    bData[i] = Math.max(-1, Math.min(1, lastB * 3.4));
    // Paul Kellet pink noise approximation for natural flame flutter & steam.
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
    b6 = w * 0.115926;
  }
  return { sampleRate: ctx.sampleRate, brown, pink, white };
}

export type TrainUpdate = {
  active: boolean;
  moving: boolean;
  listener: Vec3 | null;
};

/**
 * Procedural soundscape for the Coal Express train arena:
 * - Distance-attenuated furnace fire (deep roar, flickering mid flames, crispy coal crackles & coal flare)
 * - Steam locomotive audio (heavy iron rail rumble, rhythmic rail-joint clackety-clack, steam chug, whistle & station brake hiss)
 */
export function createTrainAmbience(resolveOut: () => AudioOut | null) {
  let bank: NoiseBank | null = null;
  let running = false;
  let activeNodes: { stop(): void; disconnect(): void }[] = [];
  let fireLowGain: GainNode | null = null;
  let fireMidGain: GainNode | null = null;
  let railGain: GainNode | null = null;

  let lastState: TrainUpdate = { active: false, moving: false, listener: null };
  let lastFire = 0;
  let crackleAccum = 0;
  let chugAccum = 0;
  let chugStep = 0;
  let clackAccum = 0;

  function ensureBank(ctx: AudioContext) {
    if (!bank || bank.sampleRate !== ctx.sampleRate) bank = createNoiseBank(ctx);
    return bank;
  }

  function ensureLoops(pair: AudioOut) {
    if (running) return;
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const now = ctx.currentTime;

    // 1. Deep firebox roar (brown noise -> lowpass modulated by slow flame LFO).
    const fireLowSrc = ctx.createBufferSource();
    fireLowSrc.buffer = noise.brown;
    fireLowSrc.loop = true;
    const fireLowFilter = ctx.createBiquadFilter();
    fireLowFilter.type = "lowpass";
    fireLowFilter.frequency.value = 210;
    fireLowFilter.Q.value = 0.9;
    const fireLowLfo = ctx.createOscillator();
    fireLowLfo.type = "sine";
    fireLowLfo.frequency.value = 2.4;
    const fireLowDepth = ctx.createGain();
    fireLowDepth.gain.value = 55;
    fireLowLfo.connect(fireLowDepth).connect(fireLowFilter.frequency);
    fireLowGain = ctx.createGain();
    fireLowGain.gain.setValueAtTime(0.0001, now);
    fireLowSrc.connect(fireLowFilter).connect(fireLowGain).connect(out);

    // 2. Mid firebox draft/flutter (pink noise -> bandpass modulated by faster flame LFO).
    const fireMidSrc = ctx.createBufferSource();
    fireMidSrc.buffer = noise.pink;
    fireMidSrc.loop = true;
    const fireMidFilter = ctx.createBiquadFilter();
    fireMidFilter.type = "bandpass";
    fireMidFilter.frequency.value = 620;
    fireMidFilter.Q.value = 0.85;
    const fireMidLfo = ctx.createOscillator();
    fireMidLfo.type = "sine";
    fireMidLfo.frequency.value = 4.1;
    const fireMidDepth = ctx.createGain();
    fireMidDepth.gain.value = 150;
    fireMidLfo.connect(fireMidDepth).connect(fireMidFilter.frequency);
    fireMidGain = ctx.createGain();
    fireMidGain.gain.setValueAtTime(0.0001, now);
    fireMidSrc.connect(fireMidFilter).connect(fireMidGain).connect(out);

    // 3. Heavy iron undercarriage rail rumble.
    const railSrc = ctx.createBufferSource();
    railSrc.buffer = noise.brown;
    railSrc.loop = true;
    const railFilter = ctx.createBiquadFilter();
    railFilter.type = "lowpass";
    railFilter.frequency.value = 108;
    railFilter.Q.value = 0.75;
    railGain = ctx.createGain();
    railGain.gain.setValueAtTime(0.0001, now);
    railSrc.connect(railFilter).connect(railGain).connect(out);

    fireLowSrc.start(now);
    fireLowLfo.start(now);
    fireMidSrc.start(now, 0.7);
    fireMidLfo.start(now);
    railSrc.start(now, 1.4);

    activeNodes = [fireLowSrc, fireLowLfo, fireMidSrc, fireMidLfo, railSrc];
    running = true;
  }

  function applyContinuousGains(pair: AudioOut, state: TrainUpdate) {
    if (!fireLowGain || !fireMidGain || !railGain) return;
    const now = pair.ctx.currentTime;
    const fire = state.active ? fireIntensity(state.listener) : 0;
    lastFire = fire;
    // Slight low-end presence plus strong warm mid flame when close to the furnace mouth.
    fireLowGain.gain.setTargetAtTime(Math.max(0.0001, fire * 0.34), now, 0.07);
    fireMidGain.gain.setTargetAtTime(Math.max(0.0001, fire * 0.23), now, 0.07);
    const railLevel = !state.active ? 0.0001 : state.moving ? 0.17 : 0.025;
    railGain.gain.setTargetAtTime(railLevel, now, 0.14);
  }

  function fireCrackle(pair: AudioOut, fire: number) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise.white;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2400 + Math.random() * 3400;
    filter.Q.value = 2.4;
    const dur = 0.014 + Math.random() * 0.022;
    const gain = ctx.createGain();
    const vol = (0.07 + Math.random() * 0.11) * fire;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(now, Math.random() * 2.2, dur + 0.015);

    // Occasional sharp hot coal pop right next to the firebox.
    if (Math.random() < 0.28) {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      const hz = 740 + Math.random() * 520;
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.36, now + 0.028);
      og.gain.setValueAtTime(0.055 * fire, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      osc.connect(og).connect(out);
      osc.start(now);
      osc.stop(now + 0.035);
    }
  }

  function playSteamChug(pair: AudioOut, accent: boolean, proximity: number) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const now = ctx.currentTime;
    const scale = (accent ? 1.25 : 0.85) * proximity;
    const dur = accent ? 0.15 : 0.12;

    // Breathy steam exhaust puff ("chug")
    const src = ctx.createBufferSource();
    src.buffer = noise.pink;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(accent ? 1050 : 840, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.095 * scale, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(now, Math.random() * 2, dur + 0.02);

    // Warm locomotive piston beat underneath
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(accent ? 132 : 108, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);
    og.gain.setValueAtTime(0.065 * scale, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(og).connect(out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function playRailClack(pair: AudioOut) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const base = ctx.currentTime;
    // Double wheel-over-rail-joint hit ("ba-dum!").
    for (const [offset, pitch, vol] of [
      [0, 1.0, 1.0],
      [0.155, 0.9, 0.82],
    ] as const) {
      const t = base + offset;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(118 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(44, t + 0.068);
      og.gain.setValueAtTime(0.095 * vol, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.072);
      osc.connect(og).connect(out);
      osc.start(t);
      osc.stop(t + 0.08);

      const src = ctx.createBufferSource();
      src.buffer = noise.white;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1480 * pitch, t);
      filter.frequency.exponentialRampToValueAtTime(680, t + 0.045);
      filter.Q.value = 2.1;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.055 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      src.connect(filter).connect(ng).connect(out);
      src.start(t, Math.random() * 2, 0.06);
    }
  }

  function stopLoops() {
    for (const node of activeNodes) {
      try {
        node.stop();
      } catch {
        /* Already stopped. */
      }
      try {
        node.disconnect();
      } catch {
        /* Already disconnected. */
      }
    }
    activeNodes = [];
    fireLowGain = null;
    fireMidGain = null;
    railGain = null;
    running = false;
  }

  return {
    /** Update continuous fire & train levels plus rhythmic chugs, rail clacks, and fire crackles. */
    update(dt: number, state: TrainUpdate) {
      lastState = state;
      const pair = resolveOut();
      if (!pair) return;
      if (!state.active) {
        if (running) applyContinuousGains(pair, state);
        return;
      }
      ensureLoops(pair);
      applyContinuousGains(pair, state);

      const stepDt = Math.min(Math.max(dt, 0), 0.1);
      if (lastFire > 0.035) {
        const rate = 2.5 + lastFire * 14;
        crackleAccum += stepDt * rate;
        if (crackleAccum >= 1) {
          crackleAccum -= 1;
          fireCrackle(pair, lastFire);
        }
      } else {
        crackleAccum = 0;
      }

      if (state.moving) {
        chugAccum += stepDt;
        if (chugAccum >= 0.23) {
          chugAccum -= 0.23;
          playSteamChug(pair, chugStep % 4 === 0, locoProximity(state.listener));
          chugStep++;
        }
        clackAccum += stepDt;
        if (clackAccum >= 0.92) {
          clackAccum -= 0.92;
          playRailClack(pair);
        }
      }
    },

    /** Resume active loops cleanly right after the browser unlocks AudioContext. */
    tick() {
      if (!lastState.active) return;
      const pair = resolveOut();
      if (!pair) return;
      ensureLoops(pair);
      applyContinuousGains(pair, lastState);
    },

    /** Classic two-toot steam locomotive whistle ("CHOO-CHOO!"). */
    whistle() {
      const pair = resolveOut();
      if (!pair) return;
      const { ctx, out } = pair;
      const noise = ensureBank(ctx);
      const base = ctx.currentTime;
      const chord = [587.33, 739.99, 880]; // D5 - F#5 - A5 warm brassy steam chord
      for (const [start, dur] of [
        [0, 0.36],
        [0.44, 0.24],
      ] as const) {
        const t = base + start;
        chord.forEach((hz, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i === 0 ? "triangle" : "sine";
          osc.frequency.setValueAtTime(hz * 0.97, t);
          osc.frequency.linearRampToValueAtTime(hz, t + 0.05);
          osc.frequency.linearRampToValueAtTime(hz * 0.985, t + dur);
          const peak = i === 0 ? 0.11 : i === 1 ? 0.08 : 0.06;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(peak, t + 0.04);
          gain.gain.setValueAtTime(peak * 0.9, t + dur - 0.06);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(gain).connect(out);
          osc.start(t);
          osc.stop(t + dur + 0.03);
        });
        // Breathy steam hiss layer in the whistle
        const src = ctx.createBufferSource();
        src.buffer = noise.pink;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 2100;
        filter.Q.value = 1.6;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.linearRampToValueAtTime(0.045, t + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(filter).connect(ng).connect(out);
        src.start(t, Math.random() * 1.5, dur + 0.03);
      }
    },

    /** Roaring flame surge + spark shower when coal is thrown into the firebox. */
    flare() {
      const pair = resolveOut();
      if (!pair) return;
      const { ctx, out } = pair;
      const noise = ensureBank(ctx);
      const now = ctx.currentTime;
      const scale = Math.max(0.32, lastFire);
      const src = ctx.createBufferSource();
      src.buffer = noise.pink;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(760, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.56);
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28 * scale, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      src.connect(filter).connect(gain).connect(out);
      src.start(now, Math.random() * 1.5, 0.62);
      for (let i = 0; i < 4; i++) {
        fireCrackle(pair, scale);
      }
    },

    /** Long compressed-steam release hiss when the train brakes into the station. */
    brakeHiss() {
      const pair = resolveOut();
      if (!pair) return;
      const { ctx, out } = pair;
      const noise = ensureBank(ctx);
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise.pink;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(640, now + 1.15);
      filter.Q.value = 1.1;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      src.connect(filter).connect(gain).connect(out);
      src.start(now, Math.random() * 1.2, 1.25);
    },

    /** Silence immediately when leaving the train arena. */
    silence() {
      lastState = { active: false, moving: false, listener: null };
      lastFire = 0;
      const pair = resolveOut();
      if (pair && running) applyContinuousGains(pair, lastState);
    },

    dispose() {
      lastState = { active: false, moving: false, listener: null };
      stopLoops();
      bank = null;
    },
  };
}

export type TrainAmbience = ReturnType<typeof createTrainAmbience>;
