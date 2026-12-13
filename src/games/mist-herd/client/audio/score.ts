import { inside } from "../../logic/forest";
import type { View } from "../../logic/rules";

// Blend the final 60 ms into the head, skipping MP3 encoder padding.
export function seam(buffer: AudioBuffer) {
  const n = Math.floor(buffer.sampleRate * 0.06),
    pad = Math.ceil(buffer.sampleRate * 0.036);
  const end = buffer.length - pad;
  if (end < pad + n * 2) return [0, buffer.duration];
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const a = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      a[end - n + i] = a[end - n + i] * (1 - u) + a[pad + i] * u;
    }
  }
  return [(pad + n) / buffer.sampleRate, end / buffer.sampleRate];
}
export function score(ctx: AudioContext, bus: GainNode, signal: AbortSignal) {
  const duck = ctx.createGain();
  duck.connect(bus);
  const tracks = ["woodland", "midnight"].map((name) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(duck);
    let loading = false;
    let source: AudioBufferSourceNode | undefined;
    return {
      gain: gain.gain,
      load() {
        if (loading) return;
        loading = true;
        void fetch("/games/mist-herd/" + name + ".pack", {
          signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        })
          .then((r) => {
            if (!r.ok) throw Error(name);
            return r.arrayBuffer();
          })
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => {
            if (signal.aborted) return;
            source = ctx.createBufferSource();
            source.buffer = b;
            source.loop = true;
            [source.loopStart, source.loopEnd] = seam(b);
            source.connect(gain);
            source.start();
          })
          .catch(() => {
            /* Sound effects still work offline. */
          });
      },
      stop() {
        source?.stop();
        source?.disconnect();
      },
    };
  });
  let state = "";
  function scene(next: "end" | "night" | "hearth" | "day") {
    if (next === state) return;
    const night = next === "night",
      now = ctx.currentTime;
    tracks[Number(night)].load();
    const level =
      next === "end" ? 0.19 : next === "hearth" ? 0.25 : night ? 0.42 : 0.38;
    tracks.forEach(({ gain }, i) => {
      const curve = new Float32Array(32),
        from = gain.value,
        to = i === Number(night) ? level : 0;
      for (let j = 0; j < curve.length; j++) {
        const u = j / (curve.length - 1);
        curve[j] = Math.sqrt((1 - u) * from * from + u * to * to);
      }
      gain.cancelScheduledValues(0);
      gain.setValueCurveAtTime(curve, now, 1.35);
    });
    state = next;
  }
  return {
    scene,
    update(v: View) {
      scene(
        v.winner
          ? "end"
          : v.night
            ? "night"
            : inside(v.actors[v.me])
              ? "hearth"
              : "day",
      );
      if (!v.night && !v.winner && (v.time < 10 || v.sanity <= 1))
        tracks[1].load();
    },
    duck() {
      const t = ctx.currentTime,
        g = duck.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0.55, t, 0.027);
      g.setTargetAtTime(1, t + 0.58, 0.32);
    },
    dispose() {
      tracks.forEach((t) => t.stop());
      duck.disconnect();
    },
  };
}
