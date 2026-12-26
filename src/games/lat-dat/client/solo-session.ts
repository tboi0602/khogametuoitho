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
import { claimAudioSession } from "./audio/engine";
import { readAudioLevels, toggleMute } from "./audio/settings";
import { createSoloAudioDriver } from "./audio/solo-audio-driver";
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
  const { mode, matchId, sessionId, players: rawPlayers, playerId, transport, options } = props();
  const dummyId = mode === "local" && rawPlayers.length === 1 ? "dummy-1" : null;
  const players = dummyId ? [...rawPlayers, { id: dummyId, name: "Hình nộm", seat: 1 }] : rawPlayers;
  const chosenLook = JSON.stringify(options.look);
  const arena = arenaFor(config.map, players.length),
    buffer = soloBuffer();
  const keys = keyboard(),
    mouse = mouseLook(canvas, events.lock),
    audio = claimAudioSession(config.map),
    audioDriver = audio.sfx ? createSoloAudioDriver(audio.sfx, playerId, audio.train) : null;
  let stopped = false,
    raf = 0,
    ready = false,
    drawn = false;
  let scene: ReturnType<typeof soloRenderer> | undefined;
  let cleanup = () => {};
  const resize = new ResizeObserver(() => scene?.resize());
  function fail(error: unknown) {
    if (stopped) return;
    cancelAnimationFrame(raf);
    console.error(error);
    events.error("Không tải được đấu trường. Hãy kiểm tra WebGL 2 và tải lại trang.");
  }

  function run(stage: ReturnType<typeof soloRenderer>) {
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
      published = 0;
    let current: SoloView | null = null;
    const send = inputSender((action) => runtime.dispatch({ ...action, seq: ++seq, round }));
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === "F3") {
        event.preventDefault();
        events.perf();
        return;
      }
      if (event.code === "KeyM") {
        const next = toggleMute(readAudioLevels());
        if (next.effects > 0) audio.sfx?.uiPop();
        return;
      }
      const playable = current?.phase === "fight" || current?.phase === "result" || current?.phase === "done";
      if (!mouse.state.locked || !playable || (current?.map === "coal-express" && current.phase !== "fight")) return;
      if (event.code === "KeyE") {
        runtime.dispatch({ type: "escape", round });
        audioDriver?.onEscape();
      }
      if (event.code === "KeyF") {
        runtime.dispatch({ type: "throw", round, seq: ++seq });
        audioDriver?.onThrow(current);
      }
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
      }
      const snapshot = host ? soloView(host) : buffer.sample(now);
      if (!snapshot) return;
      const person = snapshot.scores.find((p) => p.id === playerId);
      const pendingLook = person && JSON.stringify(person.look) !== chosenLook;
      // Show the selected outfit from the first frame, while its acknowledgement
      // is still in flight. Never change the host's view or the guest buffer.
      const v = pendingLook
        ? {
            ...snapshot,
            scores: snapshot.scores.map((p) => (p === person ? { ...p, look: options.look } : p)),
          }
        : snapshot;
      const me = v.fighters.find((f) => f.id === playerId);
      const revived = !me?.out && current?.fighters.some((f) => f.id === playerId && f.out);
      if (round !== v.round) {
        round = v.round;
        signal = -Infinity;
      }
      if (current?.round !== v.round || revived) {
        m.yaw = me?.yaw ?? 0;
        m.pitch = -0.24;
        m.left = m.right = false;
      }
      seq = Math.max(seq, me?.ack ?? 0);
      if (now - signal > 350) {
        if (ready && !person?.ready) runtime.dispatch({ type: "ready", round });
        if (dummyId && !snapshot.scores.find((p) => p.id === dummyId)?.ready) {
          runtime.dispatch({ type: "ready", round }, dummyId);
        }
        if (pendingLook) runtime.dispatch({ type: "look", look: options.look, round });
        signal = now;
      }
      const activePhase = v.phase === "fight" || (v.map !== "coal-express" && (v.phase === "result" || v.phase === "done"));
      const k = keys.read();
      if (activePhase && me && !me.out) {
        send(
          {
            type: "input",
            mx: m.locked ? k.mx : 0,
            mz: m.locked ? k.mz : 0,
            j: m.locked && k.jump,
            s: m.locked && k.sprint,
            c: m.locked && k.crouch,
            yaw: m.yaw,
            pitch: m.pitch,
            l: m.left,
            r: m.right,
          },
          now,
        );
      }
      audioDriver?.update(
        v,
        {
          moving: m.locked && (k.mx !== 0 || k.mz !== 0),
          sprint: m.locked && k.sprint,
          crouch: m.locked && k.crouch,
          jump: m.locked && k.jump,
          left: m.locked && m.left,
          right: m.locked && m.right,
        },
        elapsed,
        now / 1000,
      );
      // A guest may still be waiting for its first host snapshot after the
      // asset downloads finish. Keep the start controls locked until a real
      // frame and its player portraits are ready on a measurable canvas.
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      try {
        stage.render(v, playerId, m, elapsed);
        events.state(v, stage.portraits);
        current = v;
        if (!drawn) {
          drawn = true;
          events.loaded(stage.stats.quality);
        }
      } catch (error) {
        fail(error);
      }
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
    run(scene);
  }
  void boot().catch(fail);
  return {
    resume() {
      if (!drawn || stopped) return;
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
      audio.release();
    },
  };
}
