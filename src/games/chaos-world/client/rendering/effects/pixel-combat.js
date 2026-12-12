import { clearFrame, composite, createFrame, createFx } from "./pixelfx/core/fx.js";
import { hex, mix, toHex } from "./pixelfx/core/color.js";
import * as beam from "./pixelfx/fx/arcane/arcane-beam.js";
import * as pulse from "./pixelfx/fx/arcane/mana-burst.js";
import * as portal from "./pixelfx/fx/arcane/portal.js";
import * as firework from "./pixelfx/fx/explosions/firework-burst.js";
import * as plasma from "./pixelfx/fx/explosions/plasma-explosion.js";
import * as frost from "./pixelfx/fx/ice/frost-nova.js";
import * as blunt from "./pixelfx/fx/impacts/blunt-hit.js";
import * as crit from "./pixelfx/fx/impacts/crit-hit.js";
import * as block from "./pixelfx/fx/impacts/shield-block.js";
import * as lightning from "./pixelfx/fx/lightning/chain-lightning.js";
import * as cleave from "./pixelfx/fx/melee/heavy-cleave.js";
import * as slash from "./pixelfx/fx/melee/sword-slash.js";
import * as collect from "./pixelfx/fx/pickups/collect-burst.js";
import * as blackHole from "./pixelfx/fx/shadow/black-hole.js";

function palette(color) {
  const base = hex(color);
  const dark = hex("#13102b");
  const white = hex("#fff9ec");
  return [mix(dark, base, .25), mix(dark, base, .54), mix(dark, base, .76), base,
    mix(base, white, .35), mix(base, white, .68), white].map(toHex);
}

const recipe = {
  hammer: event => event.strong ? [cleave, 1.32, 0, 29, .26] : [slash, 1.43, 0, 20, .045],
  magnet: event => [beam, event.reach / 173, 7, 8, .26],
  hook: event => [lightning, event.reach / 174, 3, 17, .10],
  vortex: event => [pulse, event.strong ? 0.98 : 0.65, (event.reach ?? 0) * 0.66, 5, .12],
  glove: event => [crit, event.strong ? 1.09 : 0.78, (event.reach ?? 70) * 0.56, 13, .08],
  portal: event => [beam, event.reach / 195, 7, 10, .27],
  chicken: event => [slash, event.strong ? 1.78 : 1.3, -2, 20, .04],
  gravity: event => [beam, event.reach / 184, 5, 7, .24],
  frost: event => event.strong ? [frost, 1.52, 0, 29, .43, true] : [beam, event.reach / 205, 7, 10, .27],
  tesla: event => [lightning, event.reach / 146, 3, 17, .12],
  rocket: event => event.reach ? [beam, event.reach / 192, 5, 9, .30] : [firework, 1.14, 0, 17, .74, true],
  shield: event => [block, event.strong ? 1.52 : 1.13, 1, 18, .045],
  fist: event => [blunt, event.strong ? 1.3 : .85, 34, 13, .03],
  hit: event => {
    if (event.impact === undefined) return [event.strong ? crit : blunt, event.strong ? .92 : .67, 0, 13, .045];
    const scale = Math.min(1.38, .68 + event.impact * .00165);
    return [crit, scale, 0, crit.meta.options.height * scale, 0];
  },
  ko: () => [plasma, .96, 0, 0, .06, true],
  pickup: () => [collect, .78, 0, 13, .06, true],
  crane: () => [pulse, .80, 0, 12, .16, true],
  throw: () => [slash, .91, 0, 18, .05],
  warp: () => [collect, 1.05, 0, 12, .12, true],
  stumble: () => [blunt, .73, 0, 12, .04, true],
  muzzle: () => [blunt, .42, 18, 8, .045],
};

export function createPixelCombat() {
  const screens = new Map();
  const events = new Map();

  function screen(size) {
    const [w, h] = size;
    const key = w + ":" + h;
    if (!screens.has(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      screens.set(key, { canvas, ctx, frame: createFrame(w, h), pixels: ctx.createImageData(w, h) });
    }
    return screens.get(key);
  }

  function draw(ctx, id, module, color, time, x, y, angle, scale, alpha) {
    const { size, origin, loop, duration } = module.meta;
    const target = screen(size);
    let current = events.get(id);
    const tick = Math.max(0, Math.floor(time * 30) / 30);
    if (!current || current.fx.t > tick || current.module !== module || current.color !== color) {
      const seed = String(id).split("").reduce((value, char) => Math.imul(value, 31) + char.charCodeAt(0), 19) >>> 0;
      const opts = { x: origin[0], y: origin[1], seed, light: 0.62 };
      if (color) opts.palette = palette(color);
      current = { module, color, fx: createFx(module, opts) };
      events.set(id, current);
    }
    const advance = tick - current.fx.t;
    if (advance > 0) current.fx.update(advance);
    if (!loop && tick >= duration) return;
    clearFrame(target.frame);
    current.fx.draw(target.frame);
    composite(target.frame, target.pixels.data);
    target.ctx.putImageData(target.pixels, 0, 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(target.canvas, -origin[0], -origin[1]);
    ctx.restore();
  }

  const live = new Set();
  return {
    background(ctx, world) {
      live.clear();
      for (const [index, field] of world.vortices.entries()) {
        const key = `well:${field.x}:${field.y}:${index}`;
        live.add(key);
        draw(ctx, key, blackHole, null, 2.75 - field.life, field.x, field.y + 89, 0, 1.27, Math.min(1, field.life * 2.7));
      }
      for (const gate of world.gates) {
        const key = `gate:${gate.owner}:${gate.side}:${gate.x}:${gate.y}`;
        live.add(key);
        const angle = Math.atan2(gate.dy, gate.dx);
        draw(ctx, key, portal, gate.side ? "#ffaa60" : "#61f5df", ((-world.time % 2.4) + 2.4) % 2.4,
          gate.x - Math.sin(angle) * 26, gate.y + Math.cos(angle) * 26, angle, 0.56, 0.91);
      }
    },
    foreground(ctx, world) {
      const selected = world.flashes.slice(-18);
      for (const event of selected) {
        const [module, scale, along, drop, start, upright] = recipe[event.kind](event);
        const progress = Math.max(0, Math.min(1, 1 - event.life / event.duration));
        const time = start + (module.meta.duration - start) * progress;
        const angle = upright ? 0 : Math.atan2(event.dy ?? 0, event.dx ?? 1);
        const x = event.x + Math.cos(angle) * along - Math.sin(angle) * drop;
        const y = event.y + Math.sin(angle) * along + Math.cos(angle) * drop;
        live.add(event.id);
        draw(ctx, event.id, module, event.color, time, x, y, angle, scale, Math.min(1, (1 - progress) * 2.7));
      }
      for (const id of events.keys()) if (!live.has(id)) events.delete(id);
    },
  };
}
