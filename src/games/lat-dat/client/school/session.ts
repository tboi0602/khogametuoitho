import * as T from "three";
import { createGameRuntime } from "@/core/game/runtime";
import type { GameViewProps } from "@/core/game/client";
import { schoolSettings, soloConfig } from "../../logic/mode";
import { initPhysics } from "../../logic/physics";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { followCamera } from "../rendering/camera-rig";
import {
  FLAGPOLE_CENTER,
  flatDistance,
  insideClosed,
  inReach,
  nearbyPanel,
  SCHOOL_DOLL_SCALE,
  type Controls,
} from "../../logic/solo/hide-seek/movement";
import { schoolRules, markAway } from "../../logic/solo/hide-seek/rules";
import { findNearestSeat } from "../../logic/solo/hide-seek/seats";
import { SCHOOL_PROP_SPECS } from "../../logic/solo/hide-seek/throwables";
import type { SchoolView } from "../../logic/solo/hide-seek/view";
import { claimAudioSession } from "../audio/engine";
import { readAudioLevels, toggleMute } from "../audio/settings";
import { keyboard } from "../controls/keyboard";
import { mouseLook } from "../controls/mouse-look";
import type { LatDatOptions } from "../options";
import { schoolScene } from "../rendering/arena/school/campus";
import { schoolThrowables } from "../rendering/arena/school/school-throwables";
import { loadDollMesh } from "../rendering/assets/models";
import { schoolDolls } from "../rendering/characters/doll/school-dolls";
import { dollPortraits } from "../rendering/characters/doll/portraits";
import { createAdaptiveScale } from "../rendering/adaptive-scale";
import { loadQuality, saveQuality, type Quality } from "../rendering/quality";
import { controlGate, guestSync } from "./sync";

export type SchoolProps = GameViewProps<LatDatOptions>;

export type FloatingPrompt = {
  id: string;
  key: "E" | "Q" | "F" | "";
  label: string;
  tone?: "green" | "blue" | "gold";
  x: number;
  y: number;
};

export type Hud = Pick<
  SchoolView,
  | "scores"
  | "seeker"
  | "round"
  | "phase"
  | "count"
  | "seekerName"
  | "canStart"
  | "ready"
  | "total"
  | "found"
  | "jailed"
  | "carried"
  | "sitting"
  | "caught"
  | "carryingName"
  | "nearFlag"
  | "blind"
  | "stunned"
  | "holdingProp"
  | "event"
  | "seconds"
> & {
  avatars: Map<string, string>;
  quality: Quality;
  seeking: boolean;
  panel?: string;
  seat?: string;
  tag: boolean;
  hidden: boolean;
  locked: boolean;
  prompts: FloatingPrompt[];
};

const _proj = new T.Vector3();
function projectPrompt(
  camera: T.PerspectiveCamera,
  wx: number,
  wy: number,
  wz: number,
): { x: number; y: number } | null {
  _proj.set(wx, wy, wz).project(camera);
  if (_proj.z < -1 || _proj.z > 1) return null;
  const x = (_proj.x * 0.5 + 0.5) * 100;
  const y = (-_proj.y * 0.5 + 0.5) * 100;
  if (x < -10 || x > 110 || y < -10 || y > 110) return null;
  return {
    x: Math.max(8, Math.min(92, x)),
    y: Math.max(12, Math.min(82, y)),
  };
}

export function runSchool(
  canvas: HTMLCanvasElement,
  getProps: () => SchoolProps,
  display: (hud: Hud) => void,
  fail: (error: unknown) => void,
  togglePerf: () => void,
) {
  const { mode, matchId, sessionId, players, playerId, transport, rulesConfig, options } = getProps();
  const cfg = schoolSettings(soloConfig(rulesConfig).school);
  let stopped = false,
    raf = 0,
    cleanup = () => {},
    current: SchoolView | null = null;
  let go = () => {};
  let applyQuality: (next: Quality) => void = () => {};
  let quality = loadQuality();
  const stats = { fps: 0, calls: 0, triangles: 0, quality, scale: 1 };

  async function setup() {
    const [mesh] = await Promise.all([loadDollMesh(), mode === "guest" ? null : initPhysics()]);
    if (stopped) return;
    const stage = schoolScene(canvas, () => {}, quality);
    const drs = createAdaptiveScale(quality, stage.initialScale);
    stats.scale = drs.scale;
    const { space, parts, props: fittings } = stage;
    const dolls = schoolDolls(stage.scene, mesh);
    const throwables = schoolThrowables(stage.scene);
    const portraits = dollPortraits(stage.renderer, mesh);
    const camera = new T.PerspectiveCamera(60, 1, 0.05, 560);
    const rig = followCamera(
      camera,
      (focus, back, side, up, distance) => {
        let safe = space.cameraDistance(focus, back, distance);
        // Check all 4 camera frustum corners, first verifying the corner itself does not cross a thin wall!
        const corner = new T.Vector3();
        const dir = new T.Vector3();
        for (const [sx, sy] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          corner.copy(side).multiplyScalar(sx).addScaledVector(up, sy);
          const len = corner.length();
          if (len > 1e-4) {
            dir.copy(corner).divideScalar(len);
            const clear = space.cameraDistance(focus, dir, len);
            if (clear < len) corner.multiplyScalar(clear / len);
          }
          corner.add(focus);
          safe = space.cameraDistance(corner, back, safe);
        }
        return safe;
      },
      // Zoom closer proportionally to match the teacher-scale doll (SCHOOL_DOLL_SCALE = 0.76)
      { immediate: true, distance: 4.15, height: 0.4, firstPersonLift: 0.45 },
    );
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      // Keep native 1080p sharp when FPS meets target; DRS smoothly lowers scale only under sustained GPU load.
      const cap = { low: 1_050_000, medium: 2_080_000, high: 2_650_000 }[quality];
      const ratio = { low: 1, medium: 1.15, high: 1.35 }[quality];
      stage.resize(w, h, ratio, cap, drs.scale);
      stats.scale = drs.scale;
      camera.aspect = w / h;
      camera.far = 560;
      camera.updateProjectionMatrix();
    };
    applyQuality = (next: Quality) => {
      stage.setQuality(next);
      drs.reset(next, stage.initialScale);
      resize();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const audio = claimAudioSession("old-school");
    const mouse = mouseLook(canvas, () => {
      nextHud = 0;
    });
    mouse.state.yaw = Math.PI;
    mouse.state.pitch = -0.16;
    const keys = keyboard();
    const guest = mode === "guest" ? guestSync(space) : null;
    const gate = controlGate();
    let last = performance.now(),
      physAcc = 0,
      nextHud = 0,
      nextSend = 0,
      nextReady = 0,
      lastCount = 0;
    let cachedAvatars = new Map<string, string>();
    let avatarSig = "";

    const runtime = createGameRuntime({
      rules: schoolRules,
      mode,
      matchId,
      sessionId,
      players,
      playerId,
      transport,
      settings: { ...cfg, space, parts, props: fittings },
      random: Math.random,
      replaceable: true,
      onView(v) {
        guest?.push(v);
      },
    });

    const m = mouse.state;
    function input(): Controls {
      const k = keys.read();
      return {
        mx: m.locked ? k.mx : 0,
        mz: m.locked ? k.mz : 0,
        jump: m.locked && k.jump,
        sprint: m.locked && k.sprint,
        crouch: m.locked && k.crouch,
        left: m.locked && m.left,
        right: m.locked && m.right,
        yaw: m.yaw,
        pitch: m.pitch,
      };
    }

    function interact(e: KeyboardEvent) {
      if (e.code === "F3") {
        e.preventDefault();
        if (!e.repeat) togglePerf();
        return;
      }
      if (!current || !m.locked || e.repeat) return;
      if (e.code === "KeyM") {
        toggleMute(readAudioLevels());
        return;
      }
      if (e.code === "Digit1" || e.code === "Numpad1") {
        if (rig.view() !== "first") {
          rig.setView("first");
          audio.sfx?.uiPop();
        }
        return;
      }
      if (e.code === "Digit3" || e.code === "Numpad3") {
        if (rig.view() !== "third") {
          rig.setView("third");
          audio.sfx?.uiPop();
        }
        return;
      }
      if (e.code !== "KeyE" && e.code !== "KeyF" && e.code !== "KeyQ" && e.code !== "KeyG") return;
      e.preventDefault();
      if (current.blind || current.jailed || current.carried) return;
      if (e.code === "KeyG" || (e.code === "KeyF" && current.holdingProp)) {
        if (!current.holdingProp) return;
        runtime.dispatch({ type: "throw", round: current.round, input: input() });
        audio.sfx?.throwItem();
        nextHud = 0;
        nextSend = 0;
        return;
      }
      const actionType = e.code === "KeyE" ? "use" : e.code === "KeyQ" ? "sit" : "tag";
      runtime.dispatch({ type: actionType, round: current.round, input: input() });
      if (actionType === "sit" || actionType === "use") audio.sfx?.uiPop();
      nextHud = 0;
      nextSend = 0;
    }

    go = () => {
      if (!current) return;
      audio.unlock();
      if (current.canStart && mode !== "guest") runtime.dispatch({ type: "start", round: current.round });
      mouse.lock();
      nextSend = 0;
    };

    window.addEventListener("keydown", interact);
    cleanup = () => {
      window.removeEventListener("keydown", interact);
      observer.disconnect();
      runtime.state?.physics.world.free();
      runtime.dispose();
      keys.dispose();
      mouse.dispose();
      audio.release();
      throwables.dispose();
      dolls.dispose();
      stage.dispose();
    };

    let frames = 0,
      lastStats = performance.now();

    function frame(now: number) {
      if (stopped) return;
      const dt = Math.min(0.08, Math.max(0, (now - last) / 1000));
      last = now;
      const host = runtime.state;
      if (host) markAway(host, getProps().connectedPlayerIds);
      if (now >= nextReady && (!current || current.phase === "ready")) {
        runtime.dispatch({ type: "ready", look: options.look });
        nextReady = now + 750;
      }

      const controls = input();
      if (
        current &&
        !current.blind &&
        !current.jailed &&
        !current.carried &&
        (current.phase === "hide" || current.phase === "seek") &&
        (!guest || gate(controls, now))
      ) {
        runtime.dispatch({ type: "move", round: current.round, input: controls });
      }

      // Fixed-step accumulator capped at max 2 steps/frame (eliminates low-end CPU spiral-of-death stutter!)
      if (host && (mode !== "local" || m.locked)) {
        physAcc = Math.min(physAcc + dt, 1 / 28);
        const FIXED = 1 / 60;
        let steps = 0;
        while (physAcc >= FIXED && steps < 2) {
          runtime.step(FIXED, now);
          physAcc -= FIXED;
          steps++;
        }
      }
      if (mode === "host" && now >= nextSend) {
        runtime.publish();
        nextSend = now + 50;
      }

      const v = host ? schoolRules.getPlayerView(host, playerId) : guest?.sample(now);
      if (!v) return;

      if (current?.round !== v.round) {
        m.yaw = v.focus.yaw;
        m.pitch = v.focus.pitch;
        rig.reset();
        lastCount = 0;
        nextHud = 0;
      }
      if (v.phase === "hide" && v.count > lastCount) {
        lastCount = v.count;
        if (v.blind) audio.sfx?.countdown(v.count >= 100 ? 0 : 1);
        nextHud = 0;
      }
      if (v.phase !== current?.phase) {
        if (v.phase === "end") mouse.pause();
        if (v.phase === "seek") audio.sfx?.go();
        nextHud = 0;
      }
      if (current && current.round === v.round) {
        if (!current.carryingName && v.carryingName) audio.sfx?.grab();
        if (!current.holdingProp && v.holdingProp) audio.sfx?.pickup();
        if (v.propHitCount > current.propHitCount) audio.sfx?.hit("slipper", 7);
        if (v.found > current.found) audio.sfx?.jailClang();
        if (v.found < current.found) audio.sfx?.uiPop();
      }
      current = v;

      const seeking = playerId === v.seeker;
      if (!v.blind) {
        const chest = v.focus.b.length
          ? readBody(v.focus.b, PART_INDEX.chest)
          : { x: v.focus.x, y: v.focus.y + 1.1 * SCHOOL_DOLL_SCALE, z: v.focus.z };
        const lift = rig.view() === "first" ? 0.45 : 0.4;
        const safeFocus = space.safeCameraPoint(
          chest,
          { x: chest.x, y: chest.y + 0.14 * SCHOOL_DOLL_SCALE + lift, z: chest.z },
          0.16,
        );
        const distance = rig.update(
          { x: safeFocus.x, y: safeFocus.y - lift, z: safeFocus.z },
          m.yaw,
          m.pitch,
          dt,
        );
        // Final anti-X-ray clamp guarantees the camera lens never slices into a nearby wall, ceiling, or roof.
        const clampedCam = space.safeCameraPoint(safeFocus, camera.position, 0.17);
        camera.position.set(clampedCam.x, clampedCam.y, clampedCam.z);
        const actualDist = Math.hypot(
          clampedCam.x - safeFocus.x,
          clampedCam.y - safeFocus.y,
          clampedCam.z - safeFocus.z,
        );
        camera.updateMatrixWorld();
        dolls.draw(v, Math.min(distance, actualDist) > 0.72 ? v.focus : null, now / 1000, dt, camera.position);
        throwables.draw(v.props, camera.position);
        stage.render(camera, dt, false);
        if (drs.sample(dt)) resize();
        frames++;
        if (now - lastStats >= 500) {
          stats.fps = Math.round((frames * 1000) / (now - lastStats));
          stats.calls = stage.renderer.info.render.calls;
          stats.triangles = stage.renderer.info.render.triangles;
          frames = 0;
          lastStats = now;
        }
      }

      if (now >= nextHud) {
        const sig = v.scores.map((s) => `${s.id}:${s.look.outfit}:${s.look.hat}:${s.look.style}:${s.look.face}`).join("|");
        if (sig !== avatarSig) {
          avatarSig = sig;
          cachedAvatars = portraits(v.scores);
        }

        const aimPose = { ...v.focus, yaw: m.yaw, pitch: m.pitch };
        const blocked = v.blind || v.jailed || v.carried;
        const hidden = insideClosed(space, v.focus);
        const panel = blocked || (seeking && !!v.carryingName) ? undefined : nearbyPanel(space, aimPose);
        const nearSeat = blocked || (seeking && !!v.carryingName) ? null : findNearestSeat(fittings, v.focus, 2.25, space);
        const catchTarget =
          seeking && v.phase === "seek" && !v.carryingName
            ? v.others.find((q) => !q.jailed && !q.carried && inReach(space, aimPose, q))
            : undefined;

        const prompts: FloatingPrompt[] = [];
        if (!v.blind && m.locked) {
          if (panel) {
            const label = hidden ? "Mở tủ để ra" : (panel.open ? "Đóng " : "Mở ") + panel.label;
            const pt = projectPrompt(camera, panel.x, panel.y + 0.12, panel.z);
            if (pt) prompts.push({ id: "panel", key: "E", label, tone: "blue", ...pt });
          }
          if (v.sitting) {
            const pt = projectPrompt(camera, v.focus.x, v.focus.y + 1.35, v.focus.z);
            if (pt) prompts.push({ id: "sit", key: "Q", label: "Đứng dậy", tone: "gold", ...pt });
          } else if (nearSeat) {
            const pt = projectPrompt(camera, nearSeat.anchor[0], nearSeat.anchor[1], nearSeat.anchor[2]);
            if (pt) prompts.push({ id: "sit", key: "Q", label: nearSeat.label, tone: "gold", ...pt });
          }
          if (catchTarget && !v.holdingProp) {
            const pt = projectPrompt(camera, catchTarget.x, catchTarget.y + 1.65, catchTarget.z);
            if (pt) prompts.push({ id: "catch", key: "F", label: "Bắt & khiêng", tone: "green", ...pt });
          } else if (v.nearFlag) {
            const pt = projectPrompt(camera, FLAGPOLE_CENTER.x, 1.8, FLAGPOLE_CENTER.z);
            if (pt) prompts.push({ id: "flag", key: "F", label: "Đặt về Cột Cờ", tone: "green", ...pt });
          } else if (!seeking && v.phase === "seek" && !v.jailed && !v.carried) {
            // Show rescue button over nearby carrying Seeker OR jailed teammate at Flagpole!
            if (v.carryingName && !v.holdingProp) {
              const seekerAv = v.others.find((o) => o.id === v.seeker);
              if (seekerAv && flatDistance(v.focus, seekerAv) <= 3.2) {
                const pt = projectPrompt(camera, seekerAv.x, seekerAv.y + 1.85, seekerAv.z);
                if (pt) prompts.push({ id: "rescue-ram", key: "F", label: "Ủi giải cứu", tone: "green", ...pt });
              }
            }
            const captive = v.others.find((o) => o.jailed && flatDistance(v.focus, o) <= 4.2);
            if (captive) {
              const pt = projectPrompt(camera, captive.x, captive.y + 1.55, captive.z);
              if (pt) prompts.push({ id: "rescue-touch", key: "", label: "Chạm để giải cứu!", tone: "green", ...pt });
            }
          }
          // Show grab hint floating right above the closest loose throwable prop!
          if (!blocked && !v.sitting && !v.holdingProp && !(seeking && v.carryingName)) {
            let bestProp = null as (typeof v.props)[number] | null;
            let bestDist = 2.0;
            for (const prop of v.props) {
              if (prop.held) continue;
              const d = Math.hypot(prop.x - v.focus.x, prop.z - v.focus.z);
              if (d < bestDist && Math.abs(prop.y - (v.focus.y + 0.45)) < 1.35) {
                bestDist = d;
                bestProp = prop;
              }
            }
            if (bestProp) {
              const spec = SCHOOL_PROP_SPECS[bestProp.kind];
              const pt = projectPrompt(camera, bestProp.x, bestProp.y + spec.size[1] * 0.8 + 0.14, bestProp.z);
              if (pt) prompts.push({ id: "prop-" + bestProp.id, key: "", label: `Giữ chuột · Cầm ${spec.label}`, tone: "gold", ...pt });
            }
          }
        }

        display({
          quality,
          scores: v.scores,
          seeker: v.seeker,
          avatars: cachedAvatars,
          phase: v.phase,
          round: v.round,
          count: v.count,
          seekerName: v.seekerName,
          canStart: v.canStart,
          ready: v.ready,
          total: v.total,
          found: v.found,
          jailed: v.jailed,
          carried: v.carried,
          sitting: v.sitting,
          caught: v.caught,
          carryingName: v.carryingName,
          nearFlag: v.nearFlag,
          blind: v.blind,
          stunned: v.stunned,
          holdingProp: v.holdingProp,
          event: v.event,
          seconds: Math.ceil(v.seconds),
          seeking,
          hidden,
          panel: panel ? (hidden ? "Mở tủ để ra" : (panel.open ? "Đóng " : "Mở ") + panel.label) : undefined,
          seat: v.sitting ? "Đứng dậy" : nearSeat?.label,
          tag: !!catchTarget && !v.holdingProp,
          locked: m.locked,
          prompts,
        });
        nextHud = now + 55;
      }
    }

    const tick = (now: number) => {
      if (stopped) return;
      try {
        frame(now);
      } catch (error) {
        stopped = true;
        cleanup();
        fail(error);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  void setup().catch((error) => {
    if (!stopped) fail(error);
  });

  return {
    play: () => go(),
    quality(next: Quality) {
      quality = next;
      stats.quality = next;
      saveQuality(next);
      applyQuality(next);
    },
    stats: () => stats,
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      cleanup();
    },
  };
}
