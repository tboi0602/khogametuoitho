import { createGameRuntime } from "@/core/game/runtime";
import type { GameViewProps } from "@/core/game/client";
import { initPhysics } from "../logic/physics";
import type { SoloConfig } from "../logic/mode";
import { markAway } from "../logic/solo/round";
import { soloRules } from "../logic/solo/rules";
import { soloView, type SoloView } from "../logic/solo/snapshot";
import { arenaFor } from "../logic/solo/build-arena";
import type { LatDatOptions } from "./options";
import { keyboard } from "./controls/keyboard";
import { mouseLook } from "./controls/mouse-look";
import { inputSender } from "./controls/input-sender";
import { createSfx } from "./audio/sfx";
import { loadDollMesh } from "./rendering/assets/models";
import { soloRenderer } from "./rendering/solo-renderer";
import { soloBuffer } from "./rendering/solo-interpolation";
import { loadQuality, saveQuality, type Quality } from "./rendering/quality";

type Props = GameViewProps<LatDatOptions>;
type Events = {
  state: (v: SoloView, portraits: ReturnType<typeof soloRenderer>["portraits"]) => void;
  lock: (locked: boolean) => void;
  error: (message: string) => void;
  loaded: (q: Quality) => void;
  perf: () => void;
};

export function startSolo(
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  props: () => Props,
  config: SoloConfig,
  events: Events,
) {
  const { mode, matchId, sessionId, players, playerId, transport, options } = props();
  const arena = arenaFor(config.map, players.length),
    buffer = soloBuffer();
  const keys = keyboard(),
    mouse = mouseLook(canvas, events.lock),
    audio = createSfx();
  let stopped = false,
    raf = 0,
    ready = false;
  let scene: ReturnType<typeof soloRenderer> | undefined;
  let cleanup = () => {};
  const resize = new ResizeObserver(() => scene?.resize());
  function run() {
    const runtime = createGameRuntime({
      rules: soloRules,
      mode,
      matchId,
      sessionId,
      players,
      playerId,
      transport,
      settings: config,
      random: Math.random,
      publicView: true,
      replaceable: true,
      onView(v) {
        if (v.map !== arena.id || v.revision !== arena.revision) {
          events.error("Phiên bản đấu trường khác chủ phòng. Hãy tải lại trang.");
          return;
        }
        if (mode === "guest") buffer.push(v, performance.now(), (v.tick * 1000) / 60);
      },
    });
    let round = 0,
      seq = 0,
      signal = -Infinity,
      last = performance.now(),
      acc = 0,
      published = 0,
      ended = false,
      lastHit = 0;
    let current: SoloView | null = null;
    const send = inputSender((action) => runtime.dispatch({ ...action, seq: ++seq, round }));
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === "F3") {
        event.preventDefault();
        events.perf();
        return;
      }
      if (!mouse.state.locked || current?.phase !== "fight") return;
      if (event.code === "KeyE") runtime.dispatch({ type: "escape", round });
      if (event.code === "KeyF") runtime.dispatch({ type: "throw", round, seq: ++seq });
    };
    window.addEventListener("keydown", onKey);
    cleanup = () => {
      window.removeEventListener("keydown", onKey);
      runtime.dispose();
      runtime.state?.game.world.free();
    };
    const frame = (now: number) => {
      if (stopped) return;
      raf = requestAnimationFrame(frame);
      const elapsed = (now - last) / 1000;
      last = now;
      const host = runtime.state,
        m = mouse.state;
      if (host) {
        markAway(host.game, host.people, props().awayPlayerIds ?? []);
        const previous = host.game.phase;
        // Keep timers and physics in sync on low frame rates, without catching up a background tab.
        acc = Math.min(acc + elapsed, 0.25);
        while (acc >= 1 / 60) {
          runtime.step(1 / 60, now);
          acc -= 1 / 60;
        }
        if (now - published >= 50 || previous !== host.game.phase) {
          runtime.publish();
          published = now;
        }
        if (!ended && host.game.phase === "done") {
          ended = true;
          props().onMatchEnd?.();
        }
      }
      const v = host ? soloView(host) : buffer.sample(now);
      if (!v) return;
      const me = v.fighters.find((f) => f.id === playerId);
      const person = v.scores.find((p) => p.id === playerId);
      if (round !== v.round) {
        round = v.round;
        lastHit = 0;
        signal = -Infinity;
        m.yaw = me?.yaw ?? 0;
        m.pitch = -0.24;
        m.left = m.right = false;
      }
      seq = Math.max(seq, me?.ack ?? 0);
      if (now - signal > 350 && v.phase !== "done") {
        if (ready && !person?.ready) runtime.dispatch({ type: "ready", round });
        if (person && JSON.stringify(person.look) !== JSON.stringify(options.look))
          runtime.dispatch({ type: "look", look: options.look, round });
        signal = now;
      }
      if (v.phase === "fight" && me && !me.out) {
        const k = keys.read();
        send(
          {
            type: "input",
            mx: m.locked ? k.mx : 0,
            mz: m.locked ? k.mz : 0,
            j: m.locked && k.jump,
            yaw: m.yaw,
            pitch: m.pitch,
            l: m.left,
            r: m.right,
          },
          now,
        );
      }
      for (const hit of v.hits)
        if (hit.key > lastHit) {
          lastHit = hit.key;
          if (hit.target === playerId) audio.thud(hit.kick + 3);
        }
      if (current?.phase !== v.phase && v.phase === "done" && document.pointerLockElement === canvas)
        document.exitPointerLock();
      scene!.render(v, playerId, m, elapsed);
      current = v;
      events.state(v, scene!.portraits);
    };
    raf = requestAnimationFrame(frame);
  }
  async function boot() {
    const [mesh] = await Promise.all([loadDollMesh(), mode === "guest" ? null : initPhysics()]);
    if (stopped) return;
    const quality = loadQuality();
    scene = soloRenderer(canvas, overlay, arena, mesh, quality);
    scene.resize();
    resize.observe(canvas);
    run();
    events.loaded(quality);
  }
  void boot().catch((e) => {
    if (!stopped) {
      console.error(e);
      events.error("Không tải được đấu trường. Hãy kiểm tra WebGL 2 và tải lại trang.");
    }
  });
  return {
    resume() {
      ready = true;
      mouse.lock();
      audio.unlock();
    },
    stats: () => scene?.stats ?? null,
    quality(q: Quality) {
      scene?.setQuality(q);
      saveQuality(q);
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      cleanup();
      scene?.dispose();
      mouse.dispose();
      keys.dispose();
      audio.dispose();
    },
  };
}
