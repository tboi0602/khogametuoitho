import { quarryBlast } from "./quarry-blast";
import type { ItemKind } from "../../logic/solo/items";

const BLADES = new Set<ItemKind>(["longsword", "shortsword", "katana", "dagger", "spear", "trident", "axe", "doubleAxe"]);
const HEAVY = new Set<ItemKind>(["hammer", "mallet", "mace", "boulder", "crate", "shield", "pipe", "wrench"]);
const EXPLOSIVES = new Set<ItemKind>(["bomb", "dynamite", "cannon", "firecracker", "rocket", "bottleRocket"]);
const SLAP = new Set<ItemKind>(["fish", "slipper", "club", "racket", "bat", "paddle", "broom", "umbrella"]);

type AudioOut = { ctx: AudioContext; out: AudioNode };

/**
 * Procedural effects with a dedicated sample for the open quarry.
 * Can run standalone (via `createSfx()`) or plugged into the shared game mixer.
 */
export function createSfx(external?: () => AudioOut | null) {
  const quarry = quarryBlast();
  let ownCtx: AudioContext | null = null;
  let ownMaster: GainNode | null = null;
  let wind: AudioBufferSourceNode | null = null;
  let windGain: GainNode | null = null;
  let cachedNoise: AudioBuffer | null = null;

  function resolve(): AudioOut | null {
    if (external) return external();
    if (typeof window === "undefined" || typeof AudioContext === "undefined") return null;
    if (!ownCtx) {
      ownCtx = new AudioContext();
      ownMaster = ownCtx.createGain();
      ownMaster.gain.value = 0.78;
      ownMaster.connect(ownCtx.destination);
    }
    if (ownCtx.state === "suspended") void ownCtx.resume().catch(() => {});
    return ownMaster ? { ctx: ownCtx, out: ownMaster } : null;
  }

  function noiseBuffer(ctx: AudioContext) {
    if (cachedNoise && cachedNoise.sampleRate === ctx.sampleRate) return cachedNoise;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2.5), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    cachedNoise = buffer;
    return buffer;
  }

  function tone(
    ctx: AudioContext,
    out: AudioNode,
    wave: OscillatorType,
    f0: number,
    f1: number,
    duration: number,
    volume: number,
    delay = 0,
  ) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function noiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    filterType: BiquadFilterType,
    f0: number,
    f1: number,
    duration: number,
    volume: number,
    q = 1,
    delay = 0,
  ) {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, f0), t);
    if (f1 !== f0) filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(gain).connect(out);
    src.start(t, Math.random() * 1.2, duration + 0.03);
  }

  function startAmbience(enabled: boolean) {
    const pair = resolve();
    if (!pair) return;
    if (!enabled) {
      if (windGain) windGain.gain.setTargetAtTime(0.0001, pair.ctx.currentTime, 0.1);
      return;
    }
    if (!wind) {
      wind = pair.ctx.createBufferSource();
      wind.buffer = noiseBuffer(pair.ctx);
      wind.loop = true;
      const filter = pair.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      windGain = pair.ctx.createGain();
      windGain.gain.value = 0.032;
      wind.connect(filter).connect(windGain).connect(pair.out);
      wind.start();
    } else if (windGain) {
      windGain.gain.setTargetAtTime(0.032, pair.ctx.currentTime, 0.12);
    }
  }

  const jitter = () => 0.92 + Math.random() * 0.16;

  return {
    /** Call from a user gesture so browsers allow audio. */
    unlock: () => void resolve(),
    setAmbience: startAmbience,

    /** Soft cartoon footsteps (randomized pitch to sound natural). */
    step(sprint = false, crouch = false) {
      const pair = resolve();
      if (!pair) return;
      const vol = crouch ? 0.045 : sprint ? 0.115 : 0.08;
      const base = (sprint ? 165 : crouch ? 120 : 140) * jitter();
      tone(pair.ctx, pair.out, "triangle", base, base * 0.48, 0.055, vol);
      noiseBurst(pair.ctx, pair.out, "bandpass", 650 * jitter(), 380, 0.04, vol * 0.55, 1.2);
    },

    /** Bouncy cartoon jump boing-whoosh. */
    jump() {
      const pair = resolve();
      if (!pair) return;
      const p = jitter();
      tone(pair.ctx, pair.out, "sine", 210 * p, 520 * p, 0.17, 0.22);
      tone(pair.ctx, pair.out, "triangle", 150 * p, 340 * p, 0.13, 0.12);
      noiseBurst(pair.ctx, pair.out, "bandpass", 520, 1400, 0.12, 0.06, 1.4);
    },

    /** Ground landing thump scaled by drop impact. */
    land(strength = 1) {
      const pair = resolve();
      if (!pair) return;
      const s = Math.min(2, Math.max(0.4, strength));
      tone(pair.ctx, pair.out, "sine", 130 * jitter(), 46, 0.13, 0.14 * s);
      noiseBurst(pair.ctx, pair.out, "lowpass", 280 + 120 * s, 90, 0.11, 0.1 * s);
    },

    /** Rubbery slapstick grip/grab pop. */
    grab() {
      const pair = resolve();
      if (!pair) return;
      const p = jitter();
      tone(pair.ctx, pair.out, "sine", 280 * p, 490 * p, 0.075, 0.14);
      noiseBurst(pair.ctx, pair.out, "bandpass", 900, 420, 0.05, 0.07, 1.6);
    },

    /** Snappy escape burst (E key). */
    escape() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "triangle", 320, 680, 0.11, 0.18);
      tone(pair.ctx, pair.out, "sine", 540, 860, 0.1, 0.12, 0.04);
    },

    /** Weapon-aware pickup chime/clink. */
    pickup(kind?: ItemKind) {
      const pair = resolve();
      if (!pair) return;
      const p = jitter();
      if (kind && EXPLOSIVES.has(kind)) {
        tone(pair.ctx, pair.out, "triangle", 420 * p, 640 * p, 0.09, 0.18);
        noiseBurst(pair.ctx, pair.out, "highpass", 3400, 5200, 0.16, 0.09);
      } else if (kind && BLADES.has(kind)) {
        // Gleaming metallic draw ring
        tone(pair.ctx, pair.out, "sine", 1180 * p, 1860 * p, 0.14, 0.13);
        tone(pair.ctx, pair.out, "triangle", 760 * p, 1240 * p, 0.11, 0.11, 0.03);
      } else if (kind && (kind === "fish" || kind === "slipper" || kind === "club")) {
        // Silly cartoon squawk/pop
        tone(pair.ctx, pair.out, "sine", 340 * p, 620 * p, 0.09, 0.2);
        tone(pair.ctx, pair.out, "sine", 620 * p, 460 * p, 0.08, 0.12, 0.07);
      } else {
        // Warm woody / general pickup pop
        tone(pair.ctx, pair.out, "triangle", 380 * p, 580 * p, 0.08, 0.17);
        tone(pair.ctx, pair.out, "sine", 580 * p, 780 * p, 0.09, 0.13, 0.045);
      }
    },

    /** Air-cutting weapon swing whoosh. */
    swing(heavy = false) {
      const pair = resolve();
      if (!pair) return;
      const p = jitter();
      if (heavy) {
        noiseBurst(pair.ctx, pair.out, "bandpass", 520 * p, 170, 0.22, 0.18, 1.3);
        tone(pair.ctx, pair.out, "sine", 180 * p, 85, 0.16, 0.09);
      } else {
        noiseBurst(pair.ctx, pair.out, "bandpass", 1350 * p, 420, 0.15, 0.14, 1.5);
      }
    },

    /** Throw launch whoosh (+ rocket whistle for skyrocket weapons). */
    throwItem(kind?: ItemKind) {
      const pair = resolve();
      if (!pair) return;
      const p = jitter();
      noiseBurst(pair.ctx, pair.out, "bandpass", 960 * p, 290, 0.17, 0.2, 1.1);
      tone(pair.ctx, pair.out, "triangle", 440 * p, 180 * p, 0.13, 0.14);
      if (kind === "rocket" || kind === "bottleRocket") {
        // Firework ignition scream!
        tone(pair.ctx, pair.out, "sawtooth", 640 * p, 1720 * p, 0.36, 0.09, 0.03);
        noiseBurst(pair.ctx, pair.out, "highpass", 2800, 6200, 0.38, 0.13, 0.8, 0.02);
      }
    },

    /** Sparkling glass-shatter cascade when breaking a Tủ kính display case. */
    glassBreak() {
      const pair = resolve();
      if (!pair) return;
      noiseBurst(pair.ctx, pair.out, "highpass", 2600, 5600, 0.32, 0.24);
      const chimes = [1920, 2480, 3120, 1680, 2860, 3540];
      chimes.forEach((freq, i) => {
        tone(pair.ctx, pair.out, "sine", freq * jitter(), freq * 0.82, 0.14 + (i % 3) * 0.05, 0.12, i * 0.026);
      });
    },

    /** Material-aware slapstick combat impact (blade clang, frying-pan BOING, heavy BONK, wet slap). */
    hit(kind: ItemKind | undefined, kick: number, gainScale = 1) {
      const pair = resolve();
      if (!pair) return;
      const g = Math.max(0.15, Math.min(1.2, gainScale));
      const p = jitter();
      const power = Math.min(1.4, 0.65 + kick * 0.075);

      if (kind === "pan") {
        // Iconic cartoon frying-pan CLANG-BOING!!
        tone(pair.ctx, pair.out, "triangle", 520 * p, 470 * p, 0.42, 0.28 * g);
        tone(pair.ctx, pair.out, "sine", 1040 * p, 980 * p, 0.36, 0.18 * g);
        tone(pair.ctx, pair.out, "square", 785 * p, 710 * p, 0.22, 0.09 * g);
        noiseBurst(pair.ctx, pair.out, "bandpass", 1800, 900, 0.09, 0.22 * g);
      } else if (kind && BLADES.has(kind)) {
        // Crisp metallic clang + sharp impact punch
        tone(pair.ctx, pair.out, "triangle", 1320 * p, 840 * p, 0.18, 0.2 * g);
        tone(pair.ctx, pair.out, "sine", 2150 * p, 1480 * p, 0.15, 0.11 * g);
        tone(pair.ctx, pair.out, "sine", 160, 55, 0.14, 0.26 * power * g);
        noiseBurst(pair.ctx, pair.out, "bandpass", 2400, 700, 0.11, 0.2 * g);
      } else if (kind && HEAVY.has(kind)) {
        // Big resonant cartoon BONK!!
        tone(pair.ctx, pair.out, "sine", 260 * p, 68, 0.22, 0.36 * power * g);
        tone(pair.ctx, pair.out, "triangle", 430 * p, 175 * p, 0.16, 0.24 * g);
        noiseBurst(pair.ctx, pair.out, "lowpass", 520, 120, 0.18, 0.28 * g);
      } else if (kind && SLAP.has(kind)) {
        // Playful comic slap / WHACK!
        noiseBurst(pair.ctx, pair.out, "bandpass", 1650 * p, 540, 0.12, 0.28 * power * g, 0.9);
        tone(pair.ctx, pair.out, "sine", 340 * p, 120, 0.14, 0.22 * g);
      } else {
        // Punchy classic thwack
        tone(pair.ctx, pair.out, "sine", 190 * p, 58, 0.18, 0.3 * power * g);
        noiseBurst(pair.ctx, pair.out, "lowpass", 420 + kick * 35, 110, 0.16, 0.22 * g);
      }
      // Extra comic ring-out crunch on mega knockback blows
      if (kick >= 6.5) {
        tone(pair.ctx, pair.out, "sawtooth", 120, 42, 0.24, 0.14 * g);
      }
    },

    /** Backwards-compatible generic low thud. */
    thud(strength: number) {
      const pair = resolve();
      if (!pair) return;
      const s = Math.min(1.5, Math.max(0.25, strength * 0.12));
      tone(pair.ctx, pair.out, "sine", 145, 48, 0.2, 0.28 * s);
      noiseBurst(pair.ctx, pair.out, "lowpass", 240 + strength * 35, 90, 0.22, Math.min(0.45, 0.08 * strength));
    },

    /** Juicy cartoon KABOOM for bombs, TNT, cannons & firework rockets! */
    explosion(blast = 5, gainScale = 1) {
      const pair = resolve();
      if (!pair) return;
      const g = Math.max(0.2, Math.min(1.2, gainScale)) * Math.min(1.3, 0.8 + blast * 0.06);
      // Sub-bass shockwave punch
      tone(pair.ctx, pair.out, "sine", 140, 28, 0.55, 0.44 * g);
      tone(pair.ctx, pair.out, "triangle", 220, 42, 0.38, 0.28 * g);
      // Filtered explosion roar
      noiseBurst(pair.ctx, pair.out, "lowpass", 1400, 140, 0.62, 0.42 * g);
      noiseBurst(pair.ctx, pair.out, "bandpass", 820, 220, 0.48, 0.24 * g, 0.7, 0.03);
      // Playful crackling firework tail pops
      for (let i = 0; i < 4; i++) {
        noiseBurst(pair.ctx, pair.out, "bandpass", 2400 * jitter(), 900, 0.06, 0.12 * g, 1.5, 0.14 + i * 0.075);
      }
    },

    /** Dizzy warbling cartoon stars when stunned. */
    stun() {
      const pair = resolve();
      if (!pair) return;
      const notes = [880, 1046, 987, 1174, 932];
      notes.forEach((hz, i) => {
        tone(pair.ctx, pair.out, "sine", hz, hz * 0.92, 0.085, 0.11, i * 0.065);
      });
    },

    /** Arcade countdown beep (3, 2, 1). */
    countdown(n: number) {
      const pair = resolve();
      if (!pair) return;
      const hz = n <= 1 ? 660 : n === 2 ? 587 : 523;
      tone(pair.ctx, pair.out, "triangle", hz, hz * 0.99, 0.18, 0.24);
      tone(pair.ctx, pair.out, "sine", hz * 2, hz * 2, 0.12, 0.09);
    },

    /** Triumphant start horn / bell on FIGHT! */
    go() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "triangle", 523.25, 523.25, 0.16, 0.24, 0);
      tone(pair.ctx, pair.out, "triangle", 659.25, 659.25, 0.16, 0.24, 0.05);
      tone(pair.ctx, pair.out, "triangle", 783.99, 783.99, 0.28, 0.28, 0.1);
      tone(pair.ctx, pair.out, "sine", 1046.5, 1046.5, 0.36, 0.22, 0.12);
    },

    /** Comic ring-out / KO falling whistle + gong. */
    ko(isSelf: boolean) {
      const pair = resolve();
      if (!pair) return;
      // Classic cartoon slide-whistle drop!
      tone(pair.ctx, pair.out, "sine", isSelf ? 920 : 1080, isSelf ? 240 : 320, 0.42, isSelf ? 0.22 : 0.16);
      tone(pair.ctx, pair.out, "triangle", 160, 62, 0.28, isSelf ? 0.3 : 0.2, 0.18);
    },

    /** Cheerful steam-train toot + bright coin ding when scoring coal. */
    coalScore() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "sine", 987.77, 987.77, 0.1, 0.22, 0);
      tone(pair.ctx, pair.out, "sine", 1318.5, 1318.5, 0.24, 0.24, 0.08);
      // Warm soft train whistle chord
      tone(pair.ctx, pair.out, "triangle", 587.33, 582, 0.28, 0.12, 0.12);
      tone(pair.ctx, pair.out, "triangle", 739.99, 735, 0.28, 0.1, 0.12);
    },

    /** Round end fanfare (happy brass/marimba for win, playful wah-wah for loss). */
    roundWin(won: boolean) {
      const pair = resolve();
      if (!pair) return;
      if (won) {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((hz, i) => {
          tone(pair.ctx, pair.out, "triangle", hz, hz, 0.24 + (i === 3 ? 0.25 : 0), 0.22, i * 0.085);
        });
      } else {
        const drop = [440, 415.3, 392, 349.23];
        drop.forEach((hz, i) => {
          tone(pair.ctx, pair.out, "triangle", hz, hz * 0.96, i === 3 ? 0.42 : 0.18, 0.18, i * 0.13);
        });
      }
    },

    /** Grand victory celebration jingle on match finish. */
    matchWin(won: boolean) {
      const pair = resolve();
      if (!pair) return;
      if (won) {
        const melody = [
          [523.25, 0, 0.14],
          [659.25, 0.1, 0.14],
          [783.99, 0.2, 0.14],
          [1046.5, 0.3, 0.46],
          [783.99, 0.42, 0.14],
          [1046.5, 0.54, 0.56],
        ] as const;
        for (const [hz, at, dur] of melody) {
          tone(pair.ctx, pair.out, "triangle", hz, hz, dur, 0.25, at);
          tone(pair.ctx, pair.out, "sine", hz * 1.5, hz * 1.5, dur * 0.8, 0.08, at);
        }
      } else {
        const sad = [392, 369.99, 349.23, 311.13];
        sad.forEach((hz, i) => {
          tone(pair.ctx, pair.out, "triangle", hz, hz * 0.92, i === 3 ? 0.55 : 0.2, 0.2, i * 0.18);
        });
      }
    },

    /** Crisp UI click for tabs, buttons, and menus. */
    uiClick() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "triangle", 620 * jitter(), 840 * jitter(), 0.055, 0.14);
    },

    /** Bubble pop for choosing outfits, hairs, colors, and arenas. */
    uiPop() {
      const pair = resolve();
      if (!pair) return;
      const p = jitter();
      tone(pair.ctx, pair.out, "sine", 420 * p, 720 * p, 0.075, 0.16);
    },

    /** Playful dice-roll arpeggio for "Ngẫu nhiên". */
    uiShuffle() {
      const pair = resolve();
      if (!pair) return;
      [523, 659, 784, 987].forEach((hz, i) => {
        tone(pair.ctx, pair.out, "triangle", hz * jitter(), hz * 1.06, 0.07, 0.14, i * 0.042);
      });
    },

    /** Museum Heist: Police UV Lamp click + luminous hum pulse. */
    uvToggle(on: boolean) {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "triangle", on ? 540 : 820, on ? 1040 : 420, 0.11, 0.16);
      tone(pair.ctx, pair.out, "sine", on ? 880 : 620, on ? 1320 : 360, 0.16, 0.1, 0.03);
    },

    /** Museum Heist: Sticky fake-painting paste slap + mischievous chord. */
    paintPaste() {
      const pair = resolve();
      if (!pair) return;
      noiseBurst(pair.ctx, pair.out, "bandpass", 1200, 450, 0.08, 0.18, 1.2);
      tone(pair.ctx, pair.out, "triangle", 440, 587, 0.11, 0.18, 0.04);
      tone(pair.ctx, pair.out, "sine", 659, 880, 0.18, 0.16, 0.1);
    },

    /** Museum Heist: UV scanner detects a forged painting! */
    fakeAlert() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "square", 880, 880, 0.09, 0.11, 0);
      tone(pair.ctx, pair.out, "square", 1175, 1175, 0.12, 0.12, 0.11);
      tone(pair.ctx, pair.out, "triangle", 1760, 1560, 0.16, 0.1, 0.22);
    },

    /** Museum Heist: Iron cell-bar clang when a Thief is locked in jail. */
    jailClang() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "sine", 145, 52, 0.28, 0.34);
      tone(pair.ctx, pair.out, "triangle", 480, 390, 0.36, 0.2);
      tone(pair.ctx, pair.out, "square", 910, 860, 0.22, 0.08);
      noiseBurst(pair.ctx, pair.out, "bandpass", 1500, 620, 0.15, 0.22, 1.4);
    },

    /** Museum Heist: Crisp metallic jingle when stealing or using the jail key. */
    keySteal() {
      const pair = resolve();
      if (!pair) return;
      [2640, 3320, 4180, 3520].forEach((hz, i) => {
        tone(pair.ctx, pair.out, "sine", hz * jitter(), hz * 0.96, 0.09, 0.11, i * 0.04);
      });
    },

    /** Museum Heist: Vault exit doors unlocked & swinging open! */
    exitOpen() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "sine", 130, 82, 0.36, 0.26);
      [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
        tone(pair.ctx, pair.out, "triangle", hz, hz, 0.26, 0.2, 0.08 + i * 0.08);
      });
    },

    preloadQuarry() {
      const pair = resolve();
      if (pair) quarry.preload(pair.ctx);
    },

    bombBlast(volume: number) {
      const pair = resolve();
      if (!pair) return;
      quarry.preload(pair.ctx);
      if (quarry.play(pair.ctx, pair.out, volume)) return;
      noiseBurst(pair.ctx, pair.out, "lowpass", 2700, 90, 0.75, 0.66 * volume);
      tone(pair.ctx, pair.out, "sine", 105, 34, 0.42, 0.36 * volume);
    },

    /** Bomb Tag: Crisp high-pitched digital C4 piezo beep — completely distinct from round countdown! */
    bombTick(urgency: number) {
      const pair = resolve();
      if (!pair) return;
      const baseHz = 2350 + urgency * 750;
      tone(pair.ctx, pair.out, "square", baseHz, baseHz * 1.03, 0.048, 0.13 + urgency * 0.06);
      tone(pair.ctx, pair.out, "sine", baseHz * 1.5, baseHz * 1.52, 0.042, 0.07);
      if (urgency > 0.74) {
        // Urgent double-chirp right before detonation
        tone(pair.ctx, pair.out, "square", baseHz * 1.12, baseHz * 1.15, 0.036, 0.12, 0.055);
      }
    },

    /** Bomb Tag: Snappy electronic magnetic zip/latch when transferring the red time-bomb. */
    bombPass() {
      const pair = resolve();
      if (!pair) return;
      tone(pair.ctx, pair.out, "triangle", 480, 1260, 0.095, 0.22);
      tone(pair.ctx, pair.out, "square", 1680, 2240, 0.055, 0.1, 0.04);
    },

    dispose() {
      try {
        wind?.stop();
      } catch {
        /* Already stopped. */
      }
      wind = null;
      windGain = null;
      if (ownCtx) {
        void ownCtx.close().catch(() => {});
        ownCtx = null;
        ownMaster = null;
      }
    },
  };
}

export type SfxBank = ReturnType<typeof createSfx>;
