export function sounds() {
  const bank = new Map<string, HTMLAudioElement>();
  let muted = false;
  function clip(key: string) {
    let audio = bank.get(key);
    if (!audio) {
      audio = new Audio("/games/tron-trong-tranh/audio/" + key + ".wav");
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
  return {
    play,
    toggle() {
      muted = !muted;
      bank.forEach((a) => (a.muted = muted));
      return muted;
    },
    dispose() {
      bank.forEach((a) => {
        a.pause();
        a.removeAttribute("src");
      });
      bank.clear();
    },
  };
}
