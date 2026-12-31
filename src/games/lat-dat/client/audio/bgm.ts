import type { MapId } from "../../logic/mode";

export type MusicTrack = "lobby" | MapId;

type StepSpec = {
  bpm: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  /** MIDI notes (0 = rest) on a 32-step 16th-note loop (2 bars of 4/4). */
  melody: readonly number[];
  /** Counter-melody / harmony arpeggio MIDI notes (0 = rest). */
  harmony: readonly number[];
  /** Bass MIDI notes (0 = rest). */
  bass: readonly number[];
  /** 1 = kick, 2 = snare/clap, 3 = hi-hat/shaker, 4 = woodblock/chug. */
  drums: readonly number[];
  leadGain: number;
  bassGain: number;
  drumGain: number;
};

const midiToHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

// Cheerful, bouncy, non-fatiguing cartoon/slapstick loops tailored to each scene.
const TRACKS: Record<Exclude<MusicTrack, "mango-orchard">, StepSpec> = {
  "old-school": {
    bpm: 96, leadWave: "sine", bassWave: "triangle",
    leadGain: 0.11, bassGain: 0.12, drumGain: 0.05,
    melody: [76,0,0,0,79,0,81,0,0,0,79,0,74,0,0,0,72,0,0,0,76,0,74,0,0,0,0,0,67,0,0,0],
    harmony: [60,0,64,0,67,0,64,0,59,0,62,0,67,0,62,0,57,0,60,0,64,0,60,0,55,0,59,0,62,0,59,0],
    bass: [48,0,0,0,0,0,0,0,43,0,0,0,0,0,0,0,45,0,0,0,0,0,0,0,43,0,0,0,0,0,0,0],
    drums: [0,0,3,0,0,0,3,0,0,0,3,0,4,0,0,0,0,0,3,0,0,0,3,0,0,0,3,0,4,0,0,0],
  },
  // Fast, tense slapstick chase groove for Đấu Trường Truyền Bom (142 BPM).
  "bomb-tag": {
    bpm: 142,
    leadWave: "square",
    bassWave: "triangle",
    leadGain: 0.14,
    bassGain: 0.22,
    drumGain: 0.11,
    melody: [
      76, 0, 79, 81, 83, 0, 81, 79, 76, 0, 74, 76, 79, 0, 74, 0,
      76, 0, 79, 81, 84, 0, 83, 81, 79, 0, 76, 74, 72, 0, 74, 0,
    ],
    harmony: [
      64, 0, 67, 0, 71, 0, 67, 0, 64, 0, 62, 0, 67, 0, 62, 0,
      64, 0, 67, 0, 72, 0, 71, 0, 67, 0, 64, 0, 60, 0, 62, 0,
    ],
    bass: [
      52, 0, 52, 0, 55, 0, 57, 0, 52, 0, 50, 0, 48, 0, 50, 0,
      52, 0, 52, 0, 55, 0, 57, 0, 59, 0, 55, 0, 48, 0, 50, 0,
    ],
    drums: [
      1, 3, 2, 3, 1, 1, 2, 3, 1, 3, 2, 3, 1, 4, 2, 3,
      1, 3, 2, 3, 1, 1, 2, 3, 1, 3, 2, 4, 1, 2, 2, 3,
    ],
  },
  // Warm cozy marimba/kalimba lounge groove (C major, 112 BPM) for Phòng thay đồ & setup.
  lobby: {
    bpm: 112,
    leadWave: "triangle",
    bassWave: "sine",
    leadGain: 0.17,
    bassGain: 0.21,
    drumGain: 0.085,
    melody: [
      72, 0, 76, 0, 79, 0, 76, 79, 84, 0, 79, 0, 76, 0, 74, 0,
      72, 0, 74, 0, 76, 0, 72, 0, 74, 0, 79, 0, 76, 0, 0, 0,
    ],
    harmony: [
      64, 0, 0, 67, 0, 0, 64, 0, 69, 0, 0, 72, 0, 0, 69, 0,
      65, 0, 0, 69, 0, 0, 65, 0, 67, 0, 0, 71, 0, 0, 67, 0,
    ],
    bass: [
      48, 0, 0, 0, 55, 0, 0, 0, 45, 0, 0, 0, 52, 0, 0, 0,
      41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 50, 0, 43, 0,
    ],
    drums: [
      1, 0, 3, 0, 4, 0, 3, 0, 1, 0, 3, 0, 4, 0, 3, 3,
      1, 0, 3, 0, 4, 0, 3, 0, 1, 0, 3, 0, 4, 3, 4, 0,
    ],
  },
  // Bright heroic slapstick adventure (G major, 134 BPM) for Phế Tích Trên Mây.
  "sky-ruins": {
    bpm: 134,
    leadWave: "triangle",
    bassWave: "triangle",
    leadGain: 0.19,
    bassGain: 0.22,
    drumGain: 0.13,
    melody: [
      79, 0, 83, 0, 86, 0, 83, 81, 79, 0, 74, 0, 76, 79, 81, 0,
      83, 0, 86, 0, 91, 0, 88, 86, 83, 0, 81, 79, 81, 0, 79, 0,
    ],
    harmony: [
      71, 0, 0, 74, 0, 0, 71, 0, 72, 0, 0, 76, 0, 0, 72, 0,
      74, 0, 0, 79, 0, 0, 76, 0, 74, 0, 72, 0, 74, 0, 71, 0,
    ],
    bass: [
      43, 0, 55, 0, 43, 0, 55, 0, 48, 0, 60, 0, 48, 0, 55, 0,
      45, 0, 57, 0, 47, 0, 59, 0, 50, 0, 62, 0, 50, 47, 45, 0,
    ],
    drums: [
      1, 0, 3, 0, 2, 0, 3, 1, 1, 0, 3, 0, 2, 0, 3, 4,
      1, 0, 3, 0, 2, 0, 3, 1, 1, 3, 2, 0, 2, 4, 2, 0,
    ],
  },
  // Funky worksite groove with snappy xylophone & woodblocks (F major, 136 BPM) for Công Trường Lơ Lửng.
  "floating-construction": {
    bpm: 136,
    leadWave: "square",
    bassWave: "sawtooth",
    leadGain: 0.11,
    bassGain: 0.15,
    drumGain: 0.14,
    melody: [
      77, 0, 81, 77, 84, 0, 82, 0, 81, 77, 74, 0, 77, 0, 0, 0,
      79, 0, 82, 79, 86, 0, 84, 82, 81, 0, 79, 77, 79, 0, 81, 0,
    ],
    harmony: [
      69, 0, 0, 72, 0, 0, 69, 0, 70, 0, 0, 74, 0, 0, 70, 0,
      72, 0, 0, 76, 0, 0, 72, 0, 72, 0, 70, 0, 69, 0, 72, 0,
    ],
    bass: [
      41, 0, 53, 41, 0, 41, 48, 0, 46, 0, 58, 46, 0, 46, 53, 0,
      43, 0, 55, 43, 0, 43, 50, 0, 48, 0, 60, 0, 55, 53, 50, 0,
    ],
    drums: [
      1, 3, 4, 0, 2, 0, 3, 4, 1, 0, 3, 1, 2, 0, 4, 3,
      1, 3, 4, 0, 2, 0, 3, 1, 1, 4, 2, 3, 2, 4, 2, 0,
    ],
  },
  // Tropical sunny steel-drum calypso (D major, 130 BPM) for Quần Đảo Cầu Treo.
  "sky-archipelago": {
    bpm: 130,
    leadWave: "sine",
    bassWave: "triangle",
    leadGain: 0.21,
    bassGain: 0.21,
    drumGain: 0.12,
    melody: [
      74, 0, 78, 81, 0, 86, 0, 81, 83, 0, 81, 78, 0, 76, 78, 0,
      79, 0, 83, 86, 0, 88, 0, 86, 81, 0, 79, 78, 76, 0, 74, 0,
    ],
    harmony: [
      66, 0, 0, 69, 0, 0, 66, 0, 67, 0, 0, 71, 0, 0, 67, 0,
      71, 0, 0, 74, 0, 0, 71, 0, 69, 0, 67, 0, 66, 0, 69, 0,
    ],
    bass: [
      50, 0, 0, 57, 0, 0, 50, 0, 43, 0, 0, 50, 0, 0, 43, 0,
      47, 0, 0, 54, 0, 0, 47, 0, 45, 0, 52, 0, 57, 0, 45, 0,
    ],
    drums: [
      1, 0, 3, 4, 0, 3, 1, 4, 1, 0, 3, 4, 2, 0, 3, 3,
      1, 0, 3, 4, 0, 3, 1, 4, 1, 3, 2, 4, 2, 3, 4, 0,
    ],
  },
  // Fast chugging steam-train bluegrass bounce (A major, 144 BPM) for Chuyến Tàu Than.
  "coal-express": {
    bpm: 144,
    leadWave: "triangle",
    bassWave: "triangle",
    leadGain: 0.19,
    bassGain: 0.22,
    drumGain: 0.14,
    melody: [
      81, 85, 88, 85, 81, 0, 85, 88, 90, 0, 88, 85, 83, 0, 81, 0,
      86, 88, 90, 86, 83, 0, 85, 88, 85, 83, 81, 76, 81, 0, 0, 0,
    ],
    harmony: [
      73, 0, 76, 0, 73, 0, 76, 0, 74, 0, 78, 0, 76, 0, 73, 0,
      74, 0, 78, 0, 76, 0, 80, 0, 76, 0, 73, 0, 73, 0, 76, 0,
    ],
    bass: [
      45, 0, 52, 0, 45, 0, 52, 0, 50, 0, 57, 0, 45, 0, 52, 0,
      50, 0, 57, 0, 52, 0, 59, 0, 45, 0, 52, 0, 45, 49, 52, 0,
    ],
    drums: [
      1, 3, 3, 3, 2, 3, 3, 3, 1, 3, 3, 3, 2, 3, 4, 3,
      1, 3, 3, 3, 2, 3, 3, 3, 1, 3, 2, 3, 2, 4, 2, 3,
    ],
  },
  // Sneaky pizzicato heist jazz groove (A minor, 118 BPM) for Bảo Tàng Hoàng Gia.
  "museum-heist": {
    bpm: 118,
    leadWave: "triangle",
    bassWave: "sine",
    leadGain: 0.16,
    bassGain: 0.23,
    drumGain: 0.095,
    melody: [
      76, 0, 77, 0, 78, 0, 79, 0, 0, 0, 76, 0, 72, 0, 69, 0,
      74, 0, 75, 0, 76, 0, 79, 0, 81, 0, 79, 76, 75, 0, 76, 0,
    ],
    harmony: [
      0, 0, 64, 0, 0, 0, 69, 0, 0, 0, 64, 0, 0, 0, 60, 0,
      0, 0, 65, 0, 0, 0, 68, 0, 0, 0, 64, 0, 68, 0, 64, 0,
    ],
    bass: [
      45, 0, 0, 48, 0, 0, 52, 0, 53, 0, 0, 52, 0, 0, 48, 0,
      50, 0, 0, 51, 0, 0, 52, 0, 47, 0, 44, 0, 45, 0, 52, 0,
    ],
    drums: [
      1, 0, 3, 4, 0, 0, 3, 0, 1, 0, 3, 0, 4, 0, 3, 3,
      1, 0, 3, 4, 0, 0, 3, 0, 1, 3, 4, 0, 2, 0, 3, 0,
    ],
  },
};

/**
 * Procedural lookahead background music loop using Web Audio API (zero external MP3 assets).
 * Plays warm marimba music in the lobby and energetic themed slapstick tracks per arena.
 */
export function createBgm(getContext: () => AudioContext | null, getOut: () => GainNode | null) {
  let track: MusicTrack | null = null;
  let step = 0;
  let nextTime = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let noise: AudioBuffer | null = null;

  function ensureNoise(ctx: AudioContext) {
    if (noise && noise.sampleRate === ctx.sampleRate) return noise;
    const len = Math.floor(ctx.sampleRate * 0.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noise = buf;
    return buf;
  }

  function playTone(
    ctx: AudioContext,
    out: AudioNode,
    freq: number,
    time: number,
    duration: number,
    wave: OscillatorType,
    volume: number,
    cutoff = 2600,
  ) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, cutoff * 0.4), time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter).connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function playDrum(ctx: AudioContext, out: AudioNode, kind: number, time: number, vol: number) {
    if (kind === 1) {
      // Bouncy cartoon kick
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(48, time + 0.11);
      g.gain.setValueAtTime(vol * 1.35, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
      osc.connect(g).connect(out);
      osc.start(time);
      osc.stop(time + 0.14);
    } else if (kind === 2) {
      // Crisp snare / clap
      const src = ctx.createBufferSource();
      src.buffer = ensureNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(1750, time);
      hp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * 0.9, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      src.connect(hp).connect(g).connect(out);
      src.start(time);
      src.stop(time + 0.12);
    } else if (kind === 3) {
      // Light hi-hat / brushed shaker
      const src = ctx.createBufferSource();
      src.buffer = ensureNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(5200, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * 0.34, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      src.connect(hp).connect(g).connect(out);
      src.start(time);
      src.stop(time + 0.055);
    } else if (kind === 4) {
      // Playful woodblock / percussive rim tick
      playTone(ctx, out, 680, time, 0.06, "triangle", vol * 0.55, 2200);
    }
  }

  function schedule() {
    if (!track) return;
    const ctx = getContext();
    const out = getOut();
    if (!ctx || !out || ctx.state !== "running") return;
    const spec = TRACKS[track === "mango-orchard" ? "sky-archipelago" : track];
    const stepLen = 60 / spec.bpm / 4; // 16th-note duration
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.04;

    while (nextTime < ctx.currentTime + 0.16) {
      const idx = step % 32;
      const m = spec.melody[idx];
      if (m > 0) {
        playTone(ctx, out, midiToHz(m), nextTime, stepLen * 1.85, spec.leadWave, spec.leadGain, 2900);
      }
      const h = spec.harmony[idx];
      if (h > 0) {
        playTone(ctx, out, midiToHz(h), nextTime, stepLen * 1.5, "sine", spec.leadGain * 0.5, 1900);
      }
      const b = spec.bass[idx];
      if (b > 0) {
        playTone(ctx, out, midiToHz(b), nextTime, stepLen * 1.75, spec.bassWave, spec.bassGain, 900);
      }
      const d = spec.drums[idx];
      if (d > 0) {
        playDrum(ctx, out, d, nextTime, spec.drumGain);
      }
      nextTime += stepLen;
      step = (step + 1) % 32;
    }
  }

  function ensureTimer() {
    if (timer !== null) return;
    timer = setInterval(schedule, 55);
  }

  return {
    setTrack(next: MusicTrack | null) {
      if (next === track) {
        if (next) {
          ensureTimer();
          schedule();
        }
        return;
      }
      track = next;
      step = 0;
      nextTime = 0;
      if (track) {
        ensureTimer();
        schedule();
      } else if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    },
    currentTrack: () => track,
    tick: schedule,
    dispose() {
      track = null;
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}
