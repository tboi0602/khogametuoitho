import type { View } from "../../logic/rules";
import { inside } from "../../logic/forest";

export function score(ctx: AudioContext, bus: GainNode) {
  const abort = new AbortController();
  const tracks = ["woodland", "midnight"].map((name) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(bus);
    const src = ctx.createBufferSource();
    src.loop = true;
    src.connect(gain);
    void fetch("/games/mist-herd/" + name + ".mp3", { signal: abort.signal })
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((buffer) => {
        if (abort.signal.aborted) return;
        src.buffer = buffer;
        src.start();
      })
      .catch(() => {
        /* Sound effects remain available offline. */
      });
    return gain;
  });
  let state = "";
  return {
    update(v: View) {
      const warm = (!!v.hide && v.hunter) || inside(v.actors[v.me]);
      const next = v.winner
        ? "end"
        : v.night
          ? "night"
          : warm
            ? "hearth"
            : "day";
      if (next === state) return;
      state = next;
      tracks.forEach((gain, i) => {
        const level =
          state === "end"
            ? i === 0
              ? 0.22
              : 0
            : i === 1
              ? v.night
                ? 0.43
                : 0
              : v.night
                ? 0
                : warm
                  ? 0.47
                  : 0.34;
        gain.gain.setTargetAtTime(level, ctx.currentTime, 0.62);
      });
    },
    dispose() {
      abort.abort();
    },
  };
}
