import { wonRound } from "../outcome";
import { warningEnd } from "../../logic/transformation";
import { score } from "./score";
import { distance, inside, doorway } from "../../logic/forest";
import type { View } from "../../logic/rules";
import { synth } from "./synth";

export function forestAudio() {
  if (!window.AudioContext) return;
  const ctx = new AudioContext(),
    { master, note, noise, mute } = synth(ctx),
    music = score(ctx, master);
  const resume = () => {
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  };
  resume();
  window.addEventListener("pointerdown", resume);
  window.addEventListener("keydown", resume);
  let previous: View | undefined,
    foot = 1,
    step = 0,
    eat = 0,
    fire = 0,
    wind = 0,
    birds = 0;
  function update(v: View) {
    const me = v.actors[v.me];
    if (!me) return;
    const now = ctx.currentTime,
      old = previous;
    previous = v;
    if (ctx.state !== "running") return;
    const warm = (v.hunter && v.hide > 0) || inside(me),
      near = Math.max(0.04, 1 - distance(me, v.actors[v.focus]) / 23);
    music.update(v);
    if (v.winner && !old?.winner) {
      const won = wonRound(v);
      const tones = won ? [392, 494, 587, 784] : [330, 294, 247, 165];
      tones.forEach((hz, i) => {
        const delay = i * (won ? 0.13 : 0.2);
        note(hz, hz, i === 3 ? 1.5 : 0.7, 0.21, "triangle", delay, 0.025);
        note(hz / 2, hz / 2, 1, 0.11, "sine", delay, 0.04);
      });
    }
    if (now > wind) {
      noise(v.night ? 295 : 570, 3, warm ? 0.024 : 0.072, 0, 0.86);
      wind = now + 1.37;
    }
    if (warm && now >= fire) {
      noise(184, 0.66, 0.125);
      noise(
        1460 + Math.random() * 1250,
        0.028 + Math.random() * 0.071,
        0.02 + Math.random() * 0.048,
      );
      noise(978, 0.12, 0.023, 0.085);
      fire = now + 0.11 + Math.random() * 0.27;
    }
    if (!warm && now >= birds) {
      if (v.night) {
        note(368, 269, 0.57, 0.06);
        note(307, 264, 0.54, 0.04, "sine", 0.64);
      } else {
        note(1530 + Math.random() * 410, 2470, 0.21, 0.022);
        note(2420, 1860, 0.14, 0.014, "sine", 0.2);
      }
      birds = now + 3 + Math.random() * 4;
    }
    if (me.alive && me.moving && !me.jump && now >= step) {
      foot *= -1;
      const pace = me.running ? 1.26 : 0.84,
        grain = warm ? 330 : v.map === "snow" ? 2200 : 1110;
      noise(grain * (0.83 + Math.random() * 0.29), 0.132, 0.092 * pace);
      noise(grain * 0.47, 0.19, 0.094 * pace, 0.048);
      note((warm ? 142 : 94) + foot * 9, 46, 0.137, 0.098 * pace);
      if (!v.hunter) noise(grain * 0.76, 0.079, 0.07, 0.083);
      step = now + (me.running ? 0.237 : 0.397);
    }
    if (me.alive && me.eating && now >= eat) {
      noise(1800 + Math.random() * 810, 0.134, 0.105);
      noise(720, 0.113, 0.135, 0.122);
      eat = now + 0.41;
    }
    if (!old) return;
    if (v.open !== old.open && distance(me, doorway) < 13) {
      note(v.open ? 145 : 276, v.open ? 309 : 112, 0.39, 0.089, "triangle");
      noise(360, 0.19, 0.34, 0.29);
      note(83, 38, 0.16, 0.23, "triangle", 0.29);
    }
    if (v.aim && !old.aim && v.hunter) noise(720, 0.29, 0.073, 0, 0.09);
    if (v.draw && !old.draw) {
      noise(840, 0.58, 0.16 * near, 0, 0.14);
      note(96, 349, 0.6, 0.067 * near, "triangle", 0, 0.16);
    }
    if (v.shot !== old.shot) {
      note(362, 77, 0.27, 0.21 * near, "triangle");
      noise(2290, 0.32, 0.28 * near);
      noise(720, 0.39, 0.125 * near, 0.04, 0.066);
    }
    if (v.hit !== old.hit) {
      noise(390, 0.21, 0.34);
      note(166, 48, 0.27, 0.26);
      noise(869, 0.19, 0.11, 0.063);
    }
    v.actors.forEach((a, i) => {
      const before = old.actors[i];
      if (!before) return;
      const amp = Math.max(0, 1 - distance(a, me) / 14);
      if (a.boost && !before.boost && amp) {
        for (let j = 0; j < 6; j++)
          note(126 - j * 12, 48, 0.129, 0.104 * amp, "triangle", j * 0.048);
        noise(278, 0.5, 0.32 * amp);
      }
      if (a.strike && !before.strike && amp) {
        noise(546, 0.32, 0.29 * amp);
        note(109, 39, 0.47, 0.12 * amp, "triangle");
      }
    });
    if (v.change && v.change.tick !== old.change?.tick) {
      note(82, 46, 0.39, 0.16, "triangle");
      const delay = Math.max(0, warningEnd - v.change.age);
      noise(360, 1.05, 0.16, delay, 0.48);
      note(65, 34, 1.2, 0.19, "triangle", delay + 0.1);
    }
    if (v.night && !old.night) {
      note(156, 42, 1.6, 0.18, "triangle");
      noise(141, 2, 0.24, 0, 0.32);
    }
  }
  return {
    update,
    mute,
    dispose() {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      music.dispose();
      void ctx.close();
    },
  };
}
