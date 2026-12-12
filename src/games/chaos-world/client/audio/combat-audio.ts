import type { Flash } from "../../logic/model";

export function createCombatAudio() {
  let context: AudioContext | undefined;
  let last = -1;
  function unlock() {
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") void context.resume().catch(() => {});
    } catch {
      // Browsers can disable audio while the game is embedded.
    }
  }
  function play(flash: Flash) {
    if (!context || context.state !== "running") return;
    const impact = flash.kind === "hit" || flash.kind === "ko";
    const metallic = flash.kind === "hammer" || flash.kind === "hook";
    const time = context.currentTime;
    const length = impact ? 0.17 : flash.strong ? 0.28 : 0.13;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = impact || metallic ? "triangle" : flash.kind === "chicken" ? "square" : "sine";
    const start = impact ? 145 : flash.kind === "chicken" ? 540 : metallic ? 255 : 325;
    oscillator.frequency.setValueAtTime(start, time);
    oscillator.frequency.exponentialRampToValueAtTime(impact ? 42 : flash.strong ? 90 : 165, time + length);
    volume.gain.setValueAtTime(0.001, time);
    volume.gain.exponentialRampToValueAtTime(impact ? 0.14 : 0.065, time + 0.014);
    volume.gain.exponentialRampToValueAtTime(0.001, time + length);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(time);
    oscillator.stop(time + length);
  }
  return {
    unlock,
    update(flashes: Flash[]) {
      const pending = flashes.filter(flash => flash.id > last);
      for (const flash of pending) last = Math.max(last, flash.id);
      const important = pending.find(flash => flash.kind === "ko") ?? pending.find(flash => flash.kind === "hit") ?? pending[0];
      if (important) play(important);
    },
    dispose() { if (context) void context.close().catch(() => {}); },
  };
}
