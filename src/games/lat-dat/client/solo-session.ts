import { createGameRuntime } from "@/core/game/runtime";
import type { GameViewProps } from "@/core/game/client";
import { initPhysics } from "../logic/physics";
import type { SoloConfig } from "../logic/mode";
import { canPlay, markAway } from "../logic/solo/round";
import { ESCAPE_PRESSES } from "../logic/solo/escape";
import { soloRules } from "../logic/solo/rules";
import { sharedPoses, soloView, type SoloView } from "../logic/solo/snapshot";
import { localOpponents } from "../logic/solo/local-opponents";
import { arenaFor } from "../logic/solo/build-arena";
import { museumInteractions } from "./components/museum-hud";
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
  const mango = config.map === "mango-orchard";
  const museum = config.map === "museum-heist";
  const bots = mode === "local" && rawPlayers.length === 1 ? localOpponents(config) : [];
  const players = [...rawPlayers, ...bots];
  const chosenLook = JSON.stringify(options.look);
  const arena = arenaFor(config.map, players.length, config.orchard, config.museumSize, config.bomb?.size, config.train),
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
  let pasteRef: ((artwork: number, pixels: string) => void) | null = null;
  let photoDoneRef: ((artwork: number) => void) | null = null;
  let artifactDoneRef: ((artwork: number) => void) | null = null;
  let artifactTripRef: ((artwork: number) => void) | null = null;
  let cancelRef: (() => void) | null = null;
  let wakeRef: (() => void) | null = null;
  const resize = new ResizeObserver(() => scene?.resize());
  function fail(error: unknown) {
    if (stopped) return;
    cancelAnimationFrame(raf);
    console.error(error);
    events.error("Không tải được đấu trường. Hãy kiểm tra WebGL 2 và tải lại trang.");
  }

  function run(stage: ReturnType<typeof soloRenderer>) {
    let poses: ReturnType<typeof sharedPoses> | undefined;
    let publishedView: SoloView | undefined;
    const runtime = createGameRuntime({
      rules: { ...soloRules, getPlayerView: (s, id) => soloView(s, id, poses) },
      mode,
      matchId,
      sessionId,
      players,
      playerId,
      transport,
      settings: config,
      random: Math.random,
      publicView: !mango && !museum,
      replaceable: true,
      onView(v) {
        if (v.map !== arena.id || v.revision !== arena.revision) {
          events.error("Phiên bản đấu trường khác chủ phòng. Hãy tải lại trang.");
          return;
        }
        if (mode === "guest") buffer.push(v, performance.now(), (v.tick * 1000) / 60);
        else if (mode === "host") publishedView = v;
      },
    });
    let round = 0,
      seq = 0,
      signal = -Infinity,
      hudAt = -Infinity,
      last = performance.now(),
      acc = 0,
      published = 0;
    let current: SoloView | null = null;
    const send = inputSender((action) => runtime.dispatch({ ...action, seq: ++seq, round }));
    wakeRef = () => {
      signal = -Infinity;
    };
    pasteRef = (artwork, pixels) => {
      runtime.dispatch({ type: "heistPaste", artwork, pixels, round });
    };
    photoDoneRef = (artwork) => {
      runtime.dispatch({ type: "heistPhotoDone", artwork, round });
    };
    artifactDoneRef = (artwork) => {
      runtime.dispatch({ type: "artifactDone", artwork, round });
    };
    artifactTripRef = (artwork) => {
      runtime.dispatch({ type: "artifactTrip", artwork, round });
    };
    cancelRef = () => {
      runtime.dispatch({ type: "heistCancel", round });
    };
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
      if (
        (current?.museum?.self?.painting ?? -1) >= 0 ||
        (current?.museum?.self?.photoOpen ?? -1) >= 0 ||
        (current?.museum?.self?.artifactOpen ?? -1) >= 0
      ) {
        return;
      }
      if (event.code === "Digit1" || event.code === "Numpad1") {
        if (stage.cameraView() !== "first") {
          stage.setCameraView("first");
          audio.sfx?.uiPop();
        }
        return;
      }
      if (event.code === "Digit3" || event.code === "Numpad3") {
        if (stage.cameraView() !== "third") {
          stage.setCameraView("third");
          audio.sfx?.uiPop();
        }
        return;
      }
      if (!mouse.state.locked || !current || !canPlay(current.phase) || (museum && current.phase !== "fight")) return;
      if (current.map === "coal-express" && current.fighters.find(f => f.id === playerId)?.out) return;

      if (event.code === "KeyE" && current?.fighters.some((f) => f.id === playerId && f.escapePresses !== undefined)) {
        runtime.dispatch({ type: "struggle", seq: ++seq, round });
        return;
      }

      if (museum && current?.museum?.self) {
        const ms = current.museum;
        const selfRole = ms.self!;
        const interact = museumInteractions(current, playerId);

        // Strict 1:1 key binding matching the 3D object prompt (`Q` triggers ONLY `q` or Police UV; `E` triggers ONLY `e`!)
        if (event.code === "KeyQ") {
          if (interact.q && (interact.q.kind === "nextDrawer" || interact.q.kind === "roomAction" || interact.q.kind === "admire")) {
            runtime.dispatch({ type: interact.q.kind, round });
            audio.sfx?.uiPop();
          } else if (selfRole.role === "police") {
            runtime.dispatch({ type: "uvToggle", round });
          }
          return;
        }
        if (event.code === "KeyE") {
          if (!interact.e) return;
          if ((interact.e.kind === "heistStart" || interact.e.kind === "bagAction" || interact.e.kind === "snatchBag") && interact.e.artwork !== undefined) {
            audio.sfx?.grab();
            runtime.dispatch({ type: interact.e.kind, artwork: interact.e.artwork, round });
          } else if (
            interact.e.kind === "unlockGate" || interact.e.kind === "search" ||
            interact.e.kind === "powerCut" ||
            interact.e.kind === "doorToggle" ||
            interact.e.kind === "escape" ||
            interact.e.kind === "truckLoad"
          ) {
            runtime.dispatch({ type: interact.e.kind, round });
            audio.sfx?.uiPop();
          }
          return;
        }
        if (event.code === "KeyF") {
          if (selfRole.role === "police" || (selfRole.role === "thief" && !selfRole.jailed && (ms.carries.length > 0 || ms.bags.some(b => b.carrier === playerId)))) {
            runtime.dispatch({ type: "throw", round, seq: ++seq });
            audio.sfx?.grab();
          }
          return;
        }
        return;
      }

      if (event.code === "KeyE" && mango) {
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
        publishedView = undefined;
        if (mode === "host" && (now - published >= 50 || previous !== host.game.phase)) {
          // Public modes already share the whole view. Private ones can still
          // reuse the costly physics reads across all recipients in this send.
          if (mango || museum) poses = sharedPoses(host);
          try {
            runtime.publish();
            published = now;
          } finally {
            poses = undefined;
          }
        }
      }
      const snapshot = host ? publishedView ?? soloView(host, playerId) : buffer.sample(now);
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
      const previousMe = current?.fighters.find((f) => f.id === playerId);
      const previousPresses = previousMe?.escapePresses;
      if (previousPresses === ESCAPE_PRESSES - 1 && me && me.escapePresses === undefined &&
          !me.out && !me.stunned && current?.round === v.round && v.phase === "fight") audioDriver?.onEscape();
      const revived = !me?.out && previousMe?.out;
      const flying = v.map === "coal-express" && !!me?.out;
      if (round !== v.round) {
        round = v.round;
        signal = -Infinity;
      }
      if (current?.round !== v.round || revived) {
        m.yaw = me?.yaw ?? 0;
        m.pitch = -0.24;
        m.left = m.right = false;
      }
      if (flying && !previousMe?.out) m.pitch = -0.5;
      mouse.setFreeLook(flying);
      seq = Math.max(seq, me?.ack ?? 0);
      if (now - signal > 350) {
        if (ready && !person?.ready) runtime.dispatch({ type: "ready", round });
        for (const bot of bots) {
          if (!snapshot.scores.find((p) => p.id === bot.id)?.ready)
            runtime.dispatch({ type: "ready", round }, bot.id);
        }
        if (pendingLook) runtime.dispatch({ type: "look", look: options.look, round });
        signal = now;
      }
      const inHeistModal =
        (v.museum?.self?.painting ?? -1) >= 0 ||
        (v.museum?.self?.photoOpen ?? -1) >= 0 ||
        (v.museum?.self?.artifactOpen ?? -1) >= 0;
      mouse.setFrozen(inHeistModal);
      const k = keys.read();
      const taps = mango ? mouse.takePresses() : null;
      if (canPlay(v.phase) && me && !me.out) {
        send(
          {
            type: "input",
            mx: m.locked && !inHeistModal ? k.mx : 0,
            mz: m.locked && !inHeistModal ? k.mz : 0,
            j: m.locked && !inHeistModal && k.jump,
            s: m.locked && !inHeistModal && k.sprint,
            c: m.locked && !inHeistModal && k.crouch,
            yaw: m.yaw,
            pitch: m.pitch,
            l: !inHeistModal && (m.left || !!taps?.left),
            r: !inHeistModal && (m.right || !!taps?.right),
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
        stage.render(v, playerId, m, elapsed, flying && m.locked ? k : undefined);
        const urgentHud =
          !drawn ||
          previousPresses !== me?.escapePresses ||
          current?.phase !== v.phase ||
          current?.round !== v.round ||
          current?.museum?.self?.photoOpen !== v.museum?.self?.photoOpen ||
          current?.museum?.self?.painting !== v.museum?.self?.painting ||
          current?.museum?.self?.artifactOpen !== v.museum?.self?.artifactOpen ||
          current?.museum?.escapePhase !== v.museum?.escapePhase ||
          current?.museum?.self?.heistStage !== v.museum?.self?.heistStage ||
          current?.museum?.swapped !== v.museum?.swapped;
        if (urgentHud || now - hudAt >= 66) {
          events.state(v, stage.portraits);
          hudAt = now;
        }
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
      wakeRef?.();
      mouse.lock();
      audio.unlock();
    },
    completePhoto(artwork: number) {
      if (stopped) return;
      photoDoneRef?.(artwork);
    },
    completeArtifact(artwork: number) {
      if (stopped) return;
      artifactDoneRef?.(artwork);
      mouse.setFrozen(false);
      mouse.lock();
    },
    tripArtifact(artwork: number) {
      if (stopped) return;
      artifactTripRef?.(artwork);
      audio.sfx?.fakeAlert();
    },
    pastePainting(artwork: number, pixels: string) {
      if (stopped) return;
      pasteRef?.(artwork, pixels);
      mouse.setFrozen(false);
      mouse.lock();
    },
    cancelPainting() {
      if (stopped) return;
      cancelRef?.();
      mouse.setFrozen(false);
      mouse.lock();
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
