import type { View } from "../../logic/rules";
import { distance } from "../../logic/forest";
import { audioContext } from "./engine/context";
import { buses } from "./engine/buses";
import { soundBank } from "./engine/sound-bank";
import { player } from "./engine/player";
import { score } from "./score";
import { readLevels, type Levels } from "./engine/settings";
import type { Listener } from "./engine/spatial";
import { ambience, fireplace, nearestWater } from "./cues/ambience";
import { detectCues } from "./cues/detect";
import { footsteps } from "./cues/footsteps";
import type { Cue } from "./cues/cue";
import { hearing } from "./cues/hearing";
import { computeTension } from "../tension";

export function forestAudio() {
  const context = audioContext();
  if (!context) return;
  const { ctx } = context,
    abort = new AbortController();
  const bus = buses(ctx),
    bank = soundBank(ctx, abort.signal),
    music = score(ctx, bus.music, abort.signal);
  const sound = player(ctx, bus, bank, music.duck),
    steps = footsteps(),
    forest = ambience();
  let levels = readLevels(),
    previous: View | undefined,
    ear: Listener | undefined,
    nextHeart = 0,
    muted = false;
  bus.levels(levels);
  function listen(p: Listener, open: boolean) {
    ear = p;
    if (ctx.state === "running") sound.listen(p, open);
  }
  function beds(p: Listener, map: View["map"], night: boolean) {
    const play = sound.play;
    play({
      group: "ambient",
      kind: "wind",
      key: "wind",
      loop: true,
      volume: map === "snow" ? 0.33 : map === "bloom" ? 0.12 : 0.19,
      speed: night ? 0.68 : 1,
    });
    const water = nearestWater(p, map);
    if (water && distance(water, p) < 13)
      play({
        group: "ambient",
        kind: "stream",
        key: "stream",
        at: water,
        loop: true,
        range: 13,
        volume: 0.19,
      });
    else sound.stop("stream");
    if (distance(fireplace, p) < 11)
      play({
        group: "ambient",
        kind: "hearth",
        at: fireplace,
        key: "hearth",
        loop: true,
        range: 11,
        volume: 0.25,
      });
    else sound.stop("hearth");
    forest(ctx.currentTime, p, map, night, play);
  }
  function update(v: View) {
    if(previous && previous.matchId!==v.matchId){previous=undefined;nextHeart=0;sound.clear();}
    const old = previous;
    previous = v;
    const me = v.actors[v.me];
    if (!me || ctx.state !== "running" || document.hidden || muted) return;
    if (!ear) listen(me, v.open);
    const p = ear ?? me;
    bank.start();
    music.update(v);
    beds(p, v.map, v.night);
    const triggers = detectCues(old, v);
    for (let i = 0; i < v.hunters; i++)
      if (v.actors[i].action !== "draw") sound.stop("draw" + i);
    for (const f of old?.flights ?? [])
      if (!v.flights.some((a) => a.id === f.id)) sound.stop("flight" + f.id);
    for (const f of v.flights) {
      if (distance(p, f) > hearing.flight + 1) {
        sound.stop("flight" + f.id);
        continue;
      }
      sound.play({
        kind: "flight",
        group: "action",
        at: f,
        key: "flight" + f.id,
        loop: true,
        range: hearing.flight,
        volume: 0.42,
      });
    }
    for (const cue of triggers)
      if (!cue.loop) {
        if (cue.owner === v.me && !v.change) cue.at = undefined;
        sound.play(cue);
      }
    const tension = computeTension(v);
    if (tension.danger > 0.08 && ctx.currentTime >= nextHeart) {
      nextHeart = ctx.currentTime + tension.beatSeconds;
      sound.play({
        kind: "heartbeat",
        group: "ui",
        volume: 0.18 + tension.danger * 0.44,
      });
    }
    const nearby = steps(old, v, levels.others).filter(
      (c) => c.at && distance(c.at, p) < c.range!,
    );
    nearby.sort((a, b) => distance(a.at!, p) - distance(b.at!, p));
    for (const c of nearby.slice(0, 8)) {
      if (c.owner === v.me) c.at = undefined;
      sound.play(c);
    }
  }
  return {
    update,
    listen,
    mute(value: boolean) {
      muted = value;
      bus.mute(value);
      if (value) sound.clear();
    },
    levels(l: Levels) {
      levels = l;
      bus.levels(l);
    },
    preview(c: Cue, index?: number) {
      bank.start();
      return sound.play(c, index);
    },
    scene: music.scene,
    wait: bank.wait,
    start: bank.start,
    clear: sound.clear,
    dispose() {
      abort.abort();
      sound.clear();
      bank.dispose();
      music.dispose();
      context.dispose();
    },
  };
}
