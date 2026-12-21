export function sounds() {
  const bank = new Map<string, HTMLAudioElement>();
  let muted = false;
  function clip(key: string) {
    let audio = bank.get(key);
    if (!audio) {
      audio = new Audio("/games/tron-trong-tranh/audio/" + (key.startsWith("step-") ? "eleven-" + key + ".mp3" : key + ".wav"));
      bank.set(key, audio);
    }
    return audio;
  }
  // Fetch both alternating samples before the first footfall.
  clip("step-1").preload = "auto";
  clip("step-2").preload = "auto";
  function play(key: string) {
    if (muted) return;
    const audio = clip(key);
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }
  // Looping cue that keeps sounding only while it is refreshed (e.g. brush strokes).
  const idle = new Map<string, ReturnType<typeof setTimeout>>();
  function stop(key: string) {
    clearTimeout(idle.get(key));
    idle.delete(key);
    const audio = bank.get(key);
    if (audio && !audio.paused) audio.pause();
  }
  function stroke(key: string) {
    if (muted) return;
    const audio = clip(key);
    audio.loop = true;
    if (audio.paused) void audio.play().catch(() => {});
    clearTimeout(idle.get(key));
    idle.set(key, setTimeout(() => stop(key), 140));
  }
  return {
    play,
    stroke,
    stop,
    toggle() {
      muted = !muted;
      bank.forEach((a) => (a.muted = muted));
      return muted;
    },
    dispose() {
      idle.forEach((t) => clearTimeout(t));
      idle.clear();
      bank.forEach((a) => {
        a.pause();
        a.removeAttribute("src");
      });
      bank.clear();
    },
  };
}
