import type { TankMazeView, WeaponKind } from "../logic/types";

export type GameSound = "shot" | WeaponKind | "charge" | "bounce" | "ricochet-bounce" | "teleport-arrive" | "nuclear-boom" | "pickup" | "explosion" | "round" | "win" | "crate" | "fragment-hit" | "lockon";

const ORIGINAL_SOUNDS: Partial<Record<GameSound, string>> = {
  shot: "soundBullet.mp3", laser: "soundLaser.mp3", shotgun: "soundFragment.mp3",
  gatling: "soundGatlingShot.mp3", homing: "soundHomingFire.mp3",
  frag: "soundFragBomb.mp3", mine: "load.wav", deathray: "soundDeathRayFire.mp3",
  teleport: "soundTeleport.mp3", "teleport-arrive": "soundTeleport.mp3", ricochet: "soundRicochet.mp3", "ricochet-bounce": "soundRicochet.mp3", "nuclear-boom": "soundNuclear.mp3",
  charge: "soundDeathRayCharge.mp3", bounce: "pingpong.mp3", pickup: "load.wav",
  explosion: "explosion3.mp3", round: "crateSpawn.mp3",
  crate: "soundCrateLand.wav", "fragment-hit": "soundFragmentHit.wav", lockon: "soundHoming2.wav",
};

// Keep value copies: the local simulation mutates tanks and bullets in place.
export function soundSnapshot(view: TankMazeView) {
  return {
    matchId: view.matchId, round: view.round, finished: Boolean(view.result),
    tanks: view.tanks.map(({ playerId, alive, weapon, ammo, x, y, angle, charge }) => ({ playerId, alive, weapon, ammo, x, y, angle, charge })),
    bullets: view.bullets.map(({ id, ownerId, kind, vx, vy, fragment, stopped, targetSeat }) => ({ id, ownerId, kind, vx, vy, fragment, stopped, targetSeat })),
    lasers: (view.lasers ?? []).map(({ id, kind }) => ({ id, kind })),
    mines: (view.mines ?? []).map(({ id }) => id),
    blasts: (view.blasts ?? []).map(({ id, nuclear }) => ({ id, nuclear })),
    pickups: view.pickups.map(({ id }) => id),
  };
}

type Snapshot = ReturnType<typeof soundSnapshot>;
export function detectSounds(previous: Snapshot | null, next: Snapshot): GameSound[] {
  if (!previous || previous.matchId !== next.matchId) return [];
  if (previous.round !== next.round) return ["round"];
  const sounds: GameSound[] = [];
  if (next.pickups.some((id) => !previous.pickups.includes(id))) sounds.push("crate");
  for (const beam of next.lasers) if (!previous.lasers.some((old) => old.id === beam.id)) sounds.push(beam.kind ?? "laser");
  if (next.mines.some((id) => !previous.mines.includes(id))) sounds.push("mine");
  for (const blast of next.blasts) if (!previous.blasts.some((old) => old.id === blast.id)) sounds.push(blast.nuclear ? "nuclear-boom" : "explosion");
  const fired = new Set<string>();
  for (const bullet of next.bullets) {
    const old = previous.bullets.find((item) => item.id === bullet.id);
    if (bullet.fragment) {
      if (old && !old.stopped && bullet.stopped && !sounds.includes("fragment-hit")) sounds.push("fragment-hit");
      continue;
    }
    if (bullet.kind !== "ricochet" && old && old.targetSeat !== bullet.targetSeat && bullet.targetSeat !== undefined && !sounds.includes("lockon")) sounds.push("lockon");
    if (!old && !fired.has(bullet.ownerId)) {
      sounds.push(bullet.kind ?? "shot");
      fired.add(bullet.ownerId);
    } else if (old && (old.vx * bullet.vx < 0 || old.vy * bullet.vy < 0 || bullet.kind === "ricochet" && Math.abs(old.vx - bullet.vx) + Math.abs(old.vy - bullet.vy) > 20)) {
      const bounceSound = bullet.kind === "ricochet" ? "ricochet-bounce" : "bounce";
      if (!sounds.includes(bounceSound)) sounds.push(bounceSound);
    }
  }
  for (const tank of next.tanks) {
    const old = previous.tanks.find((item) => item.playerId === tank.playerId);
    if (old?.alive && !tank.alive && !sounds.includes("explosion")) sounds.push("explosion");
    if (old && tank.weapon !== "nuclear" && tank.charge > 0 && old.charge <= 0) sounds.push("charge");
    if (old && tank.weapon === "nuclear" && tank.charge > 0 && old.charge <= 0 && !sounds.includes("nuclear")) sounds.push("nuclear");
    if (old && old.weapon === "teleport" && !tank.weapon && Math.hypot(tank.x - old.x, tank.y - old.y) > 60 && !sounds.includes("teleport-arrive")) sounds.push("teleport-arrive");
    if (old && tank.weapon && (old.weapon !== tank.weapon || tank.ammo > old.ammo)) sounds.push("pickup");
  }
  if (!previous.finished && next.finished) sounds.push("win");
  return sounds;
}

export class TankAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private previous: Snapshot | null = null;
  private lastBounce = -1;
  private muted = false;
  private volume = 1;
  private musicVolume = 1;
  private samples = new Map<string, AudioBuffer>();
  private voices = new Set<AudioBufferSourceNode>();
  private sampleLoad: AbortController | null = null;
  private explosionVariant = 0;
  private musicEnabled = true;
  private active = false;
  private musicGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engine: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private nextBeat = 0;
  private beat = 0;
  private lastMoved = -1;

  // Called only from a user gesture so browser autoplay rules are respected.
  unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : .3 * this.volume;
        this.master.connect(this.context.destination);
        this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
        this.musicGain = this.context.createGain();
        this.musicGain.gain.value = 0;
        this.musicGain.connect(this.context.destination);
        this.engineGain = this.context.createGain();
        this.engineGain.gain.value = 0;
        this.engineFilter = this.context.createBiquadFilter();
        this.engineFilter.type = "lowpass";
        this.engineFilter.frequency.value = 210;
        this.engine = this.context.createOscillator();
        this.engine.type = "sawtooth";
        this.engine.frequency.value = 48;
        this.engine.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.master);
        this.engine.start();
        this.loadSamples(this.context);
        this.nextBeat = this.context.currentTime;
        this.musicTimer = setInterval(() => this.scheduleMusic(), 80);
      }
      void this.context.resume().catch(() => {});
    } catch { /* Gameplay still works when audio is unavailable. */ }
  }

  private loadSamples(context: AudioContext) {
    const controller = new AbortController();
    this.sampleLoad = controller;
    const files = new Set([...Object.values(ORIGINAL_SOUNDS), "soundGatlingMotorStart.mp3", "soundGatlingMotorStop.mp3", "explosion4.mp3", "explosion5.mp3"]);
    for (const file of files) {
      void fetch(`/games/tank-maze/audio/${file}`, { signal: controller.signal })
        .then((response) => { if (!response.ok) throw new Error("Audio unavailable"); return response.arrayBuffer(); })
        .then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => { if (this.context === context && !controller.signal.aborted) this.samples.set(file, buffer); })
        .catch(() => {}); // Synth fallback keeps sounds responsive on the first shot/offline.
    }
  }

  private sample(file: string, volume = .8) {
    const buffer = this.samples.get(file);
    if (!buffer || !this.context || !this.master) return false;
    if (this.voices.size >= 24) return true;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer; gain.gain.value = volume;
    source.connect(gain); gain.connect(this.master);
    this.voices.add(source);
    source.onended = () => { this.voices.delete(source); source.disconnect(); gain.disconnect(); };
    source.start();
    return true;
  }

  setMuted(value: boolean) {
    this.muted = value;
    if (this.context && this.master) this.master.gain.setTargetAtTime(value ? 0 : .3 * this.volume, this.context.currentTime, .015);
    this.updateAmbient();
  }

  setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    this.setMuted(this.muted);
  }

  setMusicVolume(value: number) {
    this.musicVolume = Math.max(0, Math.min(1, value));
    this.updateAmbient();
  }

  setMusicEnabled(value: boolean) {
    this.musicEnabled = value;
    this.updateAmbient();
  }

  setActive(value: boolean) {
    if (this.active === value) return;
    this.active = value;
    if (value && this.context) this.nextBeat = this.context.currentTime;
    this.updateAmbient();
  }

  private updateAmbient() {
    if (!this.context) return;
    this.musicGain?.gain.setTargetAtTime(this.active && this.musicEnabled && !this.muted ? .1 * this.musicVolume : 0, this.context.currentTime, .04);
    if (!this.active) this.engineGain?.gain.setTargetAtTime(0, this.context.currentTime, .025);
  }

  private scheduleMusic() {
    const context = this.context;
    if (!context || context.state !== "running" || !this.active || this.muted || !this.musicEnabled) return;
    if (this.nextBeat < context.currentTime) this.nextBeat = context.currentTime;
    // Original 112 BPM arcade loop, sequenced against the audio clock.
    const melody = [69, 72, 76, 72, 67, 71, 74, 71, 65, 69, 72, 69, 67, 71, 74, 76];
    const bass = [45, 43, 41, 43];
    while (this.nextBeat < context.currentTime + .15) {
      const delay = this.nextBeat - context.currentTime;
      const note = melody[this.beat % melody.length];
      const frequency = 440 * 2 ** ((note - 69) / 12);
      this.tone(frequency, frequency, .17, .13, delay, "triangle", this.musicGain!);
      if (this.beat % 2 === 0) {
        const low = 440 * 2 ** ((bass[Math.floor(this.beat / 4) % 4] - 69) / 12);
        this.tone(low, low, .32, .22, delay, "sine", this.musicGain!);
        this.tone(115, 38, .1, .24, delay, "sine", this.musicGain!);
      }
      this.beat += 1;
      this.nextBeat += 60 / 112 / 2;
    }
  }

  observe(view: TankMazeView, audible: boolean) {
    const next = soundSnapshot(view);
    const sounds = detectSounds(this.previous, next);
    const moved = this.previous?.round === next.round && next.tanks.some((tank) => {
      const old = this.previous?.tanks.find((item) => item.playerId === tank.playerId);
      return tank.alive && old && (Math.hypot(tank.x - old.x, tank.y - old.y) > .1 || Math.abs(tank.angle - old.angle) > .002);
    });
    const motorStarting = next.tanks.some((tank) => tank.weapon === "gatling" && tank.charge > 0 && (this.previous?.tanks.find((old) => old.playerId === tank.playerId)?.charge ?? 0) <= 0);
    const motorStopping = this.previous?.tanks.some((old) => old.weapon === "gatling" && old.charge !== 0 && !next.tanks.some((tank) => tank.playerId === old.playerId && tank.weapon === "gatling" && tank.charge !== 0));
    this.previous = next;
    this.setActive(audible && !view.result);
    if (this.context && this.engineGain && this.engine) {
      if (moved) this.lastMoved = this.context.currentTime;
      const driving = audible && !view.result && this.context.currentTime - this.lastMoved < .12;
      this.engineGain.gain.setTargetAtTime(driving ? .13 : 0, this.context.currentTime, .045);
      this.engine.frequency.setTargetAtTime(driving ? 64 : 42, this.context.currentTime, .08);
    }
    if (!audible || this.muted || this.context?.state !== "running") return;
    if (motorStarting) this.sample("soundGatlingMotorStart.mp3", .45);
    if (motorStopping) this.sample("soundGatlingMotorStop.mp3", .4);
    for (const sound of sounds) if (sound !== "charge" || !motorStarting) this.play(sound);
  }

  private tone(from: number, to: number, duration: number, volume: number, delay = 0, type: OscillatorType = "sine", destination = this.master!) {
    const context = this.context!;
    const time = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, time);
    oscillator.frequency.exponentialRampToValueAtTime(to, time + duration);
    gain.gain.setValueAtTime(.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + .005);
    gain.gain.exponentialRampToValueAtTime(.001, time + duration);
    oscillator.connect(gain); gain.connect(destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(time); oscillator.stop(time + duration + .01);
  }

  private burst(duration: number, volume: number, frequency: number) {
    const context = this.context!;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = this.noise;
    filter.type = "lowpass"; filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + duration);
    source.connect(filter); filter.connect(gain); gain.connect(this.master!);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(); source.stop(context.currentTime + duration);
  }

  private play(sound: GameSound) {
    if (sound === "bounce") {
      if (this.context!.currentTime - this.lastBounce < .07) return;
      this.lastBounce = this.context!.currentTime;
    }
    const original = sound === "explosion" ? ["explosion3.mp3", "explosion4.mp3", "explosion5.mp3"][this.explosionVariant++ % 3] : ORIGINAL_SOUNDS[sound];
    if (original && this.sample(original, sound === "gatling" || sound === "bounce" ? .5 : .8)) return;
    switch (sound) {
      case "shot": this.tone(160, 45, .12, .45, 0, "triangle"); this.burst(.07, .3, 1600); break;
      case "laser": this.tone(1600, 180, .24, .22, 0, "sawtooth"); break;
      case "shotgun": this.burst(.22, .65, 2400); this.tone(100, 35, .2, .5); break;
      case "gatling": this.burst(.045, .25, 2200); this.tone(180, 60, .055, .2, 0, "square"); break;
      case "homing": this.burst(.35, .35, 900); this.tone(160, 600, .3, .18, 0, "sawtooth"); break;
      case "teleport": this.tone(220, 1320, .28, .38, 0, "sine"); this.burst(.16, .3, 1800); break;
      case "teleport-arrive": this.burst(.24, .48, 1100); this.tone(1320, 260, .38, .42, 0, "sine"); this.tone(660, 1320, .2, .3, .08, "triangle"); break;
      case "ricochet": this.tone(900, 1500, .08, .18, 0, "square"); break;
      case "cloaked": this.tone(720, 180, .2, .16, 0, "triangle"); this.burst(.12, .12, 900); break;
      case "nuclear":
        this.tone(90, 32, 1.1, .48, 0, "sawtooth");
        this.tone(220, 55, .8, .24, .08, "triangle");
        this.burst(.45, .5, 260);
        break;
      case "nuclear-boom":
        this.tone(120, 28, 1.25, .95, 0, "sawtooth");
        this.tone(48, 18, 1.4, 1, .03, "square");
        this.burst(1.05, 1, 180);
        this.burst(.5, .8, 520);
        break;
      case "frag": this.tone(100, 35, .18, .4); this.burst(.08, .25, 750); break;
      case "mine": this.tone(420, 220, .07, .2, 0, "square"); break;
      case "charge": this.tone(100, 750, .7, .1, 0, "triangle"); break;
      case "deathray": this.tone(1100, 60, .4, .3, 0, "sawtooth"); this.burst(.25, .3, 1800); break;
      case "crate": this.tone(220, 140, .08, .15); break;
      case "fragment-hit": this.burst(.04, .1, 1200); break;
      case "lockon": this.tone(660, 880, .06, .12); break;
      case "bounce":
        this.tone(1300, 650, .055, .12, 0, "triangle"); break;
      case "ricochet-bounce":
        this.tone(420, 1500, .12, .22, 0, "square"); this.burst(.06, .14, 2600); break;
      case "pickup": [520, 780, 1040].forEach((note, index) => this.tone(note, note, .12, .25, index * .075)); break;
      case "explosion": this.burst(.55, .8, 700); this.tone(90, 25, .45, .6); break;
      case "round": this.tone(440, 660, .15, .2); this.tone(880, 880, .2, .2, .15); break;
      case "win": [523, 659, 784, 1047].forEach((note, index) => this.tone(note, note, .3, .22, index * .12)); break;
    }
  }

  close() {
    this.sampleLoad?.abort(); this.sampleLoad = null;
    for (const voice of this.voices) { try { voice.stop(); } catch {} }
    this.voices.clear(); this.samples.clear();
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.engine?.stop();
    this.engine?.disconnect(); this.engineFilter?.disconnect(); this.engineGain?.disconnect(); this.musicGain?.disconnect();
    if (this.context) void this.context.close().catch(() => {});
    this.context = null; this.master = null; this.noise = null; this.previous = null;
    this.engine = null; this.engineFilter = null; this.engineGain = null; this.musicGain = null;
  }
}
