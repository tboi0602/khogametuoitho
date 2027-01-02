import type { FartTogetherView, TransientEvent } from "../../logic/types";

type SustainedFartVoice = {
  osc: OscillatorNode;
  sub: OscillatorNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  noiseSrc: AudioBufferSourceNode;
  noiseGain: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  baseFreq: number;
  stopping: boolean;
};

// Distinct comical brassy pitch per seat so 2-8 teammates sound like a hilarious tuba-trumpet band!
const SEAT_BASE_FREQS = [84, 114, 66, 98, 128, 74, 106, 90];

/**
 * Pure Web Audio comedy SFX engine for Fart Together.
 * Supports CONTINUOUS SUSTAINED fart streams per hippo while holding the fart key
 * (dynamic pitch/flutter modulation with gas meter + trailing release sputter),
 * plus crisp one-shot SFX for sync boom, poop splat, slap, geyser splash, bounce, croc snap, and fanfare.
 */
export class FartAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private voices = new Map<string, SustainedFartVoice>();
  private volume = 0.8;
  private muted = false;
  private lastEventId = 0;
  private matchId = "";

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      this.noiseBuf = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Soft pink-ish filtered noise for realistic comical air-rush texture
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.8;
    }
    return buf;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    if (m) this.stopAllSustained();
  }

  stopAllSustained(): void {
    for (const id of [...this.voices.keys()]) {
      this.releaseVoice(id, true);
    }
  }

  observe(view: FartTogetherView, active: boolean): void {
    if (this.matchId !== view.matchId) {
      this.matchId = view.matchId;
      this.lastEventId = view.events.at(-1)?.id ?? 0;
      this.stopAllSustained();
      return;
    }

    if (!active || this.muted || !this.ctx || !this.master || this.ctx.state !== "running" || view.phase !== "playing") {
      this.stopAllSustained();
    } else {
      this.syncSustainedFarts(view);
    }

    for (const ev of view.events) {
      if (ev.id <= this.lastEventId) continue;
      this.lastEventId = ev.id;
      if (active) this.playEvent(ev);
    }
  }

  private syncSustainedFarts(view: FartTogetherView): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const turbo = view.raft.turboTime > 0;
    const activeHippos = view.hippos.filter((h) => h.farting);
    const activeIds = new Set(activeHippos.map((h) => h.playerId));
    const mixScale = 1 / Math.sqrt(Math.max(1, activeHippos.length));

    // Release voices for hippos who stopped farting
    for (const id of [...this.voices.keys()]) {
      if (!activeIds.has(id)) {
        this.releaseVoice(id, false);
      }
    }

    // Start or smoothly modulate sustained voices for every actively farting hippo!
    for (const h of activeHippos) {
      let voice = this.voices.get(h.playerId);
      if (!voice) {
        voice = this.startVoice(h.seat, turbo);
        this.voices.set(h.playerId, voice);
      }
      if (voice.stopping) continue;

      const gasFrac = Math.max(0, Math.min(1, h.gas / 100));
      // Pitch starts full & rich, rises slightly with squeaky tension when gas < 30%, roars higher in Turbo!
      const strainLift = gasFrac < 0.3 ? (1 - gasFrac / 0.3) * 0.38 : 0;
      const flutterWobble = Math.sin(view.elapsed * 9.5 + h.seat * 1.9) * 0.09;
      const targetFreq = voice.baseFreq * (turbo ? 1.32 : 1.0) * (1 + strainLift + flutterWobble);
      voice.osc.frequency.setTargetAtTime(targetFreq, now, 0.035);
      voice.sub.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.035);

      // Flutter rate speeds up comically as tank nears empty or turbo kicks in
      const flutterHz = turbo ? 36 : 21 + (1 - gasFrac) * 15;
      voice.lfo.frequency.setTargetAtTime(flutterHz, now, 0.05);
      voice.lfoGain.gain.setTargetAtTime(turbo ? 26 : 16 + (1 - gasFrac) * 10, now, 0.05);

      // Resonant filter sweeps open on turbo or high power
      const cutoff = turbo ? 1050 : 420 + h.fartPower * 240 + (1 - gasFrac) * 180;
      voice.filter.frequency.setTargetAtTime(cutoff, now, 0.04);

      const targetGain = (turbo ? 0.25 : 0.19) * mixScale * Math.max(0.45, h.fartPower);
      voice.gain.gain.setTargetAtTime(targetGain, now, 0.03);
      voice.noiseGain.gain.setTargetAtTime(turbo ? 0.28 : 0.14, now, 0.04);
    }
  }

  private startVoice(seat: number, turbo: boolean): SustainedFartVoice {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const baseFreq = SEAT_BASE_FREQS[seat % SEAT_BASE_FREQS.length] * (0.94 + Math.random() * 0.12);

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(baseFreq * 1.25, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.08);

    const sub = ctx.createOscillator();
    sub.type = "square";
    sub.frequency.setValueAtTime(baseFreq * 0.5, now);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.28;

    // Vibrato LFO creates the unmistakable wet flapping/sputtering fart texture
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(24 + (seat % 3) * 4, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(18, now);
    lfo.connect(lfoGain).connect(osc.frequency);

    // Filtered air-rush noise layered into the brassy core
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuf!;
    noiseSrc.loop = true;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(turbo ? 0.28 : 0.14, now);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(turbo ? 1020 : 560, now);
    filter.Q.value = 5.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.025);

    osc.connect(filter);
    sub.connect(subGain).connect(filter);
    noiseSrc.connect(noiseGain).connect(filter);
    filter.connect(gain).connect(this.master!);

    osc.start(now);
    sub.start(now);
    lfo.start(now);
    noiseSrc.start(now);

    return { osc, sub, lfo, lfoGain, noiseSrc, noiseGain, filter, gain, baseFreq, stopping: false };
  }

  private releaseVoice(id: string, immediate: boolean): void {
    const voice = this.voices.get(id);
    if (!voice || !this.ctx) return;
    this.voices.delete(id);
    voice.stopping = true;

    const now = this.ctx.currentTime;
    const releaseDur = immediate ? 0.03 : 0.13;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.001, voice.gain.gain.value), now);
      if (!immediate) {
        // Comical descending trailing "pffft" drop when letting go!
        voice.osc.frequency.cancelScheduledValues(now);
        voice.osc.frequency.setValueAtTime(Math.max(40, voice.osc.frequency.value), now);
        voice.osc.frequency.exponentialRampToValueAtTime(Math.max(32, voice.baseFreq * 0.56), now + releaseDur);
      }
      voice.gain.gain.exponentialRampToValueAtTime(0.0008, now + releaseDur);
      const stopAt = now + releaseDur + 0.02;
      voice.osc.stop(stopAt);
      voice.sub.stop(stopAt);
      voice.lfo.stop(stopAt);
      voice.noiseSrc.stop(stopAt);
    } catch {
      /* Audio node already stopped. */
    }
  }

  private playEvent(ev: TransientEvent): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== "running") return;
    switch (ev.kind) {
      case "sync":
        this.playSyncBoom();
        break;
      case "poop":
        if (ev.playerId) this.releaseVoice(ev.playerId, true);
        this.playPoop();
        break;
      case "slap":
        this.playSlap();
        break;
      case "bounce":
        this.playBounce(ev.intensity ?? 0.8);
        break;
      case "geyser":
        this.playGeyser();
        break;
      case "damage":
      case "croc-bite":
        this.playDamage(ev.kind === "croc-bite");
        break;
      case "sink":
        this.stopAllSustained();
        this.playSink();
        break;
      case "checkpoint":
        this.playChime([523.25, 659.25, 783.99]);
        break;
      case "chili":
        this.playChime([440, 587.33, 880]);
        break;
      case "win":
        this.stopAllSustained();
        this.playChime([523.25, 659.25, 783.99, 1046.5]);
        break;
      case "fart":
        // Handled continuously by syncSustainedFarts!
        break;
    }
  }

  private playSyncBoom(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.18);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  private playPoop(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.13);
    osc.frequency.exponentialRampToValueAtTime(148, now + 0.24);
    gain.gain.setValueAtTime(0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  private playSlap(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1450;
    const gain = ctx.createGain();
    gain.gain.value = 0.45;
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(now);
  }

  private playGeyser(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    if (!this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.25);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(now);
    src.stop(now + 0.44);
  }

  private playBounce(intensity: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.11);
    gain.gain.setValueAtTime(0.22 * Math.max(0.35, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playDamage(croc: boolean): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(croc ? 180 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.24);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  private playSink(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.45);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  private playChime(notes: number[]): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  close(): void {
    this.stopAllSustained();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
    }
  }
}
