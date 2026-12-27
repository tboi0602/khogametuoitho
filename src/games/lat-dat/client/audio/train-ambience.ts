import { ENGINE_Z, FIREBOX } from "../../logic/solo/maps/train";

export type AudioOut = { ctx: AudioContext; out: AudioNode };
export type Vec3 = { x: number; y: number; z: number };

const FIRE_FULL_DIST = 1.6;
const FIRE_MAX_DIST = 22;
const CHUG_INTERVAL = 0.215;
const CLACK_INTERVAL = 0.86;
const WHISTLE_INTERVAL = 28;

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

/** Gentle `[0.72, 1.0]` proximity boost for steam engine chugs as the player nears the locomotive. */
export function locoProximity(pos: Vec3 | null): number {
  if (!pos) return 0.78;
  const dist = Math.max(0, ENGINE_Z + 4 - pos.z);
  return Math.max(0.72, Math.min(1, 1 - (dist / 36) * 0.28));
}

type NoiseBank = {
  sampleRate: number;
  brown: AudioBuffer;
  pink: AudioBuffer;
  white: AudioBuffer;
};

function normalizeChannel(data: Float32Array, peak = 0.95) {
  let max = 0;
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i]);
    if (a > max) max = a;
  }
  if (max < 1e-6) return;
  const scale = peak / max;
  for (let i = 0; i < data.length; i++) data[i] *= scale;
}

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
    // Warm brown noise for deep firebox roar & heavy undercarriage rumble.
    lastB = (lastB + 0.024 * w) / 1.024;
    bData[i] = lastB;
    // Paul Kellet pink noise for natural flame draft, steam chugs, and steel rail roll.
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    pData[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
  }
  // Peak-normalize colored noise so filter & gain staging stay loud and predictable on all speakers.
  normalizeChannel(bData, 0.95);
  normalizeChannel(pData, 0.95);
  return { sampleRate: ctx.sampleRate, brown, pink, white };
}

export type TrainUpdate = {
  active: boolean;
  moving: boolean;
  listener: Vec3 | null;
};

/**
 * Procedural soundscape for the Coal Express train arena:
 * - Distance-attenuated furnace fire (warm roar, flickering mid flames, crispy coal crackles & flare)
 * - Running steam train audio (steel wheel-on-rail roll, rhythmic rail-joint "cạch-cạch",
 *   4-stroke steam locomotive "xình-xịch", departure & valley whistles, and station brake hiss)
 */
export function createTrainAmbience(resolveOut: () => AudioOut | null) {
  let bank: NoiseBank | null = null;
  let running = false;
  let activeNodes: { stop(): void; disconnect(): void }[] = [];
  let fireLowGain: GainNode | null = null;
  let fireMidGain: GainNode | null = null;
  let railLowGain: GainNode | null = null;
  let railMidGain: GainNode | null = null;

  let lastState: TrainUpdate = { active: false, moving: false, listener: null };
  let lastFire = 0;
  let crackleAccum = 0;
  let chugAccum = CHUG_INTERVAL;
  let chugStep = 0;
  let clackAccum = CLACK_INTERVAL * 0.8;
  let whistleAccum = 0;

  function ensureBank(ctx: AudioContext) {
    if (!bank || bank.sampleRate !== ctx.sampleRate) bank = createNoiseBank(ctx);
    return bank;
  }

  function ensureLoops(pair: AudioOut) {
    if (running) return;
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const now = ctx.currentTime;

    // 1. Deep firebox roar (brown noise -> warm lowpass modulated by slow flame LFO).
    const fireLowSrc = ctx.createBufferSource();
    fireLowSrc.buffer = noise.brown;
    fireLowSrc.loop = true;
    const fireLowFilter = ctx.createBiquadFilter();
    fireLowFilter.type = "lowpass";
    fireLowFilter.frequency.value = 230;
    fireLowFilter.Q.value = 0.85;
    const fireLowLfo = ctx.createOscillator();
    fireLowLfo.type = "sine";
    fireLowLfo.frequency.value = 2.4;
    const fireLowDepth = ctx.createGain();
    fireLowDepth.gain.value = 60;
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
    fireMidFilter.frequency.value = 640;
    fireMidFilter.Q.value = 0.8;
    const fireMidLfo = ctx.createOscillator();
    fireMidLfo.type = "sine";
    fireMidLfo.frequency.value = 4.1;
    const fireMidDepth = ctx.createGain();
    fireMidDepth.gain.value = 160;
    fireMidLfo.connect(fireMidDepth).connect(fireMidFilter.frequency);
    fireMidGain = ctx.createGain();
    fireMidGain.gain.setValueAtTime(0.0001, now);
    fireMidSrc.connect(fireMidFilter).connect(fireMidGain).connect(out);

    // 3. Running train low bogie rumble (brown noise -> lowpass 185 Hz for audible warmth on all speakers).
    const railLowSrc = ctx.createBufferSource();
    railLowSrc.buffer = noise.brown;
    railLowSrc.loop = true;
    const railLowFilter = ctx.createBiquadFilter();
    railLowFilter.type = "lowpass";
    railLowFilter.frequency.value = 185;
    railLowFilter.Q.value = 0.7;
    railLowGain = ctx.createGain();
    railLowGain.gain.setValueAtTime(0.0001, now);
    railLowSrc.connect(railLowFilter).connect(railLowGain).connect(out);

    // 4. Running train metallic steel-wheel-on-rail roll (pink noise -> 460 Hz bandpass with wheel-spin LFO).
    const railMidSrc = ctx.createBufferSource();
    railMidSrc.buffer = noise.pink;
    railMidSrc.loop = true;
    const railMidFilter = ctx.createBiquadFilter();
    railMidFilter.type = "bandpass";
    railMidFilter.frequency.value = 460;
    railMidFilter.Q.value = 0.75;
    const railMidLfo = ctx.createOscillator();
    railMidLfo.type = "sine";
    railMidLfo.frequency.value = 3.8;
    const railMidDepth = ctx.createGain();
    railMidDepth.gain.value = 70;
    railMidLfo.connect(railMidDepth).connect(railMidFilter.frequency);
    railMidGain = ctx.createGain();
    railMidGain.gain.setValueAtTime(0.0001, now);
    railMidSrc.connect(railMidFilter).connect(railMidGain).connect(out);

    fireLowSrc.start(now);
    fireLowLfo.start(now);
    fireMidSrc.start(now, 0.7);
    fireMidLfo.start(now);
    railLowSrc.start(now, 1.4);
    railMidSrc.start(now, 2.1);
    railMidLfo.start(now);

    activeNodes = [fireLowSrc, fireLowLfo, fireMidSrc, fireMidLfo, railLowSrc, railMidSrc, railMidLfo];
    running = true;
  }

  function applyContinuousGains(pair: AudioOut, state: TrainUpdate) {
    if (!fireLowGain || !fireMidGain || !railLowGain || !railMidGain) return;
    const now = pair.ctx.currentTime;
    const fire = state.active ? fireIntensity(state.listener) : 0;
    lastFire = fire;
    fireLowGain.gain.setTargetAtTime(Math.max(0.0001, fire * 0.24), now, 0.07);
    fireMidGain.gain.setTargetAtTime(Math.max(0.0001, fire * 0.2), now, 0.07);
    railLowGain.gain.setTargetAtTime(!state.active ? 0.0001 : state.moving ? 0.24 : 0.055, now, 0.14);
    railMidGain.gain.setTargetAtTime(!state.active ? 0.0001 : state.moving ? 0.14 : 0.015, now, 0.14);
  }

  function fireCrackle(pair: AudioOut, fire: number) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise.white;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2500 + Math.random() * 3200;
    filter.Q.value = 2.2;
    const dur = 0.015 + Math.random() * 0.022;
    const gain = ctx.createGain();
    const vol = (0.08 + Math.random() * 0.11) * fire;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(now, Math.random() * 2.2, dur + 0.015);

    // Occasional sharp hot coal pop right next to the firebox.
    if (Math.random() < 0.3) {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      const hz = 760 + Math.random() * 520;
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.36, now + 0.028);
      og.gain.setValueAtTime(0.065 * fire, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      osc.connect(og).connect(out);
      osc.start(now);
      osc.stop(now + 0.035);
    }
  }

  /** Distinct 4-stroke steam locomotive exhaust ("xình-xịch-xình-xịch"). */
  function playSteamChug(pair: AudioOut, beat: number, proximity: number) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const now = ctx.currentTime;
    const strong = beat === 0;
    const mid = beat === 2;
    const scale = (strong ? 1.25 : mid ? 1.0 : 0.8) * proximity;
    const dur = strong ? 0.165 : 0.135;

    // Breathy high-pressure steam exhaust puff ("xình / xịch")
    const src = ctx.createBufferSource();
    src.buffer = noise.pink;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(strong ? 1220 : mid ? 1020 : 880, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    filter.Q.value = 0.95;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.2 * scale, now + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(now, Math.random() * 2, dur + 0.02);

    // Warm piston mechanical thump underneath
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(strong ? 162 : 132, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    og.gain.setValueAtTime(0.14 * scale, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(og).connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Iconic steel wheel-bogie rail-joint clackety-clack ("cạch-cạch"). */
  function playRailClack(pair: AudioOut) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const base = ctx.currentTime;
    for (const [offset, pitch, vol] of [
      [0, 1.0, 1.0],
      [0.148, 0.91, 0.86],
    ] as const) {
      const t = base + offset;
      // Heavy metallic bogie thud (audible on both subwoofers & laptop speakers)
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(175 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.072);
      og.gain.setValueAtTime(0.2 * vol, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.076);
      osc.connect(og).connect(out);
      osc.start(t);
      osc.stop(t + 0.085);

      // Crisp iron-on-rail clack transient
      const src = ctx.createBufferSource();
      src.buffer = noise.white;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1680 * pitch, t);
      filter.frequency.exponentialRampToValueAtTime(720, t + 0.05);
      filter.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.19 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      src.connect(filter).connect(ng).connect(out);
      src.start(t, Math.random() * 2, 0.07);
    }
  }

  function playWhistle(pair: AudioOut, volume = 1) {
    const { ctx, out } = pair;
    const noise = ensureBank(ctx);
    const base = ctx.currentTime;
    const chord = [587.33, 739.99, 880]; // Warm D-major steam locomotive horn
    for (const [start, dur] of [
      [0, 0.38],
      [0.46, 0.26],
    ] as const) {
      const t = base + start;
      chord.forEach((hz, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(hz * 0.965, t);
        osc.frequency.linearRampToValueAtTime(hz, t + 0.055);
        osc.frequency.linearRampToValueAtTime(hz * 0.985, t + dur);
        const peak = (i === 0 ? 0.16 : i === 1 ? 0.115 : 0.085) * volume;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.045);
        gain.gain.setValueAtTime(peak * 0.9, t + dur - 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(out);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
      // Breathy steam hiss layer inside the horn
      const src = ctx.createBufferSource();
      src.buffer = noise.pink;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 2100;
      filter.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.085 * volume, t + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(ng).connect(out);
      src.start(t, Math.random() * 1.5, dur + 0.03);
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
    railLowGain = null;
    railMidGain = null;
    running = false;
  }

  return {
    /** Update continuous fire & train levels plus rhythmic chugs, rail clacks, crackles, and periodic whistles. */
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
        if (chugAccum >= CHUG_INTERVAL) {
          chugAccum -= CHUG_INTERVAL;
          playSteamChug(pair, chugStep % 4, locoProximity(state.listener));
          chugStep++;
        }
        clackAccum += stepDt;
        if (clackAccum >= CLACK_INTERVAL) {
          clackAccum -= CLACK_INTERVAL;
          playRailClack(pair);
        }
        whistleAccum += stepDt;
        if (whistleAccum >= WHISTLE_INTERVAL) {
          whistleAccum = 0;
          playWhistle(pair, 0.72);
        }
      } else {
        // Ready to chug & clack right away as soon as the train departs.
        chugAccum = CHUG_INTERVAL;
        clackAccum = CLACK_INTERVAL * 0.8;
        whistleAccum = 0;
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

    /** Classic two-toot steam locomotive whistle ("TU-TÚUU!"). */
    whistle() {
      whistleAccum = 0;
      const pair = resolveOut();
      if (!pair) return;
      playWhistle(pair, 1);
    },

    /** Roaring flame surge + spark shower when coal is thrown into the firebox. */
    flare() {
      const pair = resolveOut();
      if (!pair) return;
      const { ctx, out } = pair;
      const noise = ensureBank(ctx);
      const now = ctx.currentTime;
      const scale = Math.max(0.35, lastFire);
      const src = ctx.createBufferSource();
      src.buffer = noise.pink;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(820, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(210, now + 0.56);
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.26 * scale, now + 0.06);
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
      filter.frequency.exponentialRampToValueAtTime(620, now + 1.15);
      filter.Q.value = 1.05;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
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
