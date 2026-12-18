import type { Cue } from "./cues/cue";
import { streamBed } from "./stream-bed";
// Short, reusable mono buffers. No per-note oscillator or timer survives playback.
export function synth(ctx: AudioContext) {
  const buffers = new Map<string, AudioBuffer>();
  // Prepare continuous textures once before the first game frame.
  buffers.set("stream", streamBed(ctx));
  for (const kind of ["wind", "hearth"]) {
    const buffer = ctx.createBuffer(1, 16_000 * 4, 16_000);
    const data = buffer.getChannelData(0);
    let low = 0,
      slow = 0;
    for (let i = 0; i < data.length; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.2;
      slow += (low - slow) * 0.056;
      const value = kind === "wind" ? (low - slow) * 0.55 : slow * 1.57;
      data[i] = value * Math.min(1, i / 64, (data.length - i - 1) / 64);
    }
    buffers.set(kind, buffer);
  }
  return (kind: Cue["kind"]) => {
    const cached = buffers.get(kind);
    if (cached) return cached;
    const end = kind === "win" || kind === "lose";
    const shift = kind === "morph" || kind === "night" || kind === "blend";
    const rhythm = kind === "heartbeat";
    const duration = end
      ? 1.7
      : shift
        ? 1.32
        : rhythm
          ? 0.37
          : kind === "dash"
            ? 0.42
            : kind === "draw"
              ? 0.45
              : kind === "bee"
                ? 1.2
                : kind === "hungry"
                  ? 0.72
                  : kind === "rustle"
                    ? 0.56
                    : 0.29;
    const sr = 24000,
      b = ctx.createBuffer(1, Math.floor(sr * duration), sr),
      data = b.getChannelData(0);
    let low = 0,
      slow = 0,
      phase = 0;
    const melody = kind === "win" ? [392, 494, 587, 784] : [330, 294, 247, 165];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr,
        u = t / duration,
        noise = Math.random() * 2 - 1;
      low += (noise - low) * (kind === "stream" ? 0.41 : 0.14);
      slow += (low - slow) * 0.038;
      const env = Math.min(t * 120, 1) * (1 - u) ** 2;
      let val =
        (low * 0.85 +
          noise * 0.075 +
          Math.sin(6.283 * t * (108 - 30 * u)) * 0.18) *
        env;
      if (end) {
        val = 0;
        for (let j = 0; j < 4; j++) {
          const age = t - j * (kind === "win" ? 0.145 : 0.207);
          if (age < 0) break;
          const a = age * melody[j] * Math.PI * 2;
          val +=
            (Math.sin(a) +
              0.34 * Math.sin(a * 2.002) +
              0.26 * Math.sin(a * 0.5)) *
            0.22 *
            Math.min(age * 72, 1) *
            Math.exp(-4.6 * age);
        }
      } else if (shift) {
        const x = kind === "blend" ? 1 - u : u;
        val =
          (slow * 2 +
            low * 0.28 +
            Math.sin(6.283 * t * (118 - x * 38)) * 0.32) *
          Math.sin(Math.PI * u);
      } else if (rhythm || kind === "sanity") {
        const age = t < 0.155 ? t : t - 0.155;
        val =
          0.58 * Math.sin(age * (t < 0.155 ? 411 : 325)) * Math.exp(-age * 22);
      } else if (kind === "dash") {
        phase += (6.283 * (112 - 56 * u + 18 * Math.sin(t * 108))) / sr;
        val =
          (Math.tanh(Math.sin(phase) * 2) * 0.38 + low * 0.47) *
          Math.sin(Math.PI * u);
      } else if (kind === "hungry") {
        // Low stomach growl + heavy breath tell when fake deer food < 30%.
        phase += (6.283 * (74 - 22 * u + 14 * Math.sin(t * 26))) / sr;
        const rumble = Math.sin(phase) * (0.55 + 0.45 * Math.sin(t * 17));
        val = (rumble * 0.48 + slow * 0.9) * Math.sin(Math.PI * u) ** 1.3;
      } else if (kind === "rustle") {
        // Crisp leaf rustle + subtle crunch when a berry bush is raided.
        const burst = 0.55 + 0.45 * Math.sin(t * 38);
        val = ((noise - low) * 0.42 + low * 0.36) * burst * Math.sin(Math.PI * u);
      } else if (kind === "bee" || kind === "chime" || kind === "tick") {
        phase +=
          (6.283 *
            (kind === "bee"
              ? 198 + 14 * Math.sin(t * 21)
              : kind === "tick"
                ? 720
                : 1296)) /
          sr;
        val =
          (Math.sin(phase) + 0.32 * Math.sin(phase * 2.01)) *
          0.29 *
          (kind === "bee" ? Math.sin(Math.PI * u) : env);
      } else if (kind === "flight" || kind === "draw")
        val = low * Math.sin(Math.PI * u);
      data[i] = val;
    }
    buffers.set(kind, b);
    return b;
  };
}
