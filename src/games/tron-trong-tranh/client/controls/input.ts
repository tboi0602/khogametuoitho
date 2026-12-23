import { whistles } from "../audio/whistle";
import { footsteps } from "../audio/footsteps";
import { gameKeyboard } from "./game-keyboard";
import { poseWheel } from "./pose-wheel";
import type { stage } from "../rendering/renderer";
import type { Action } from "../../logic/actions";
import type { View } from "../../logic/rules";
import { paintSender } from "../painting/paint-channel";
import { brush } from "../painting/brush";
import { sounds } from "../audio/cues";
import { practiceTarget, target } from "../../logic/sight";
import { activePose } from "../../logic/doll";

export function controls(
  canvas: HTMLCanvasElement,
  id: string,
  scene: ReturnType<typeof stage>,
  send: (a: Action) => void,
) {
  const wheelMenu = poseWheel();
  const calls = whistles();
  let suspended = false;
  const keys = new Set<string>(),
    ink = brush(),
    sender = paintSender(),
    audio = sounds();
  const look = {
    yaw: 0,
    pitch: -0.15,
    zoom: 3.75,
    third: true,
    painting: false,
    kick: 0,
    outline: true,
    focus: 0,
    replay: false,
    watch: "",
  };
  const ui = {
    painting: false,
    color: 0x45b8a5,
    size: 20,
    picker: false,
    muted: false,
    seq: 0,
    recent: [] as number[],
    focus: 0,
    outline: true,
    replay: false,
    flash: 0,
    practice: "",
    locked: false,
    third: true,
    fixed: false,
    poseMenu: false,
  };
  let v: View | undefined,
    drag = false,
    drawing = false,
    prevX = 0,
    prevY = 0;
  const editable = () =>
    v?.phase === "hide" && (v.solo || v.seeker !== id) && !v.ready.includes(id);
  const inLobby = () =>
    v?.phase === "lobby" && v.lobby.some((p) => p.id === id);
  const activeHider = () =>
    v?.phase === "seek" && !v.seekers.includes(id)
      ? v.dolls.find((d) => d.id === id && !d.caught)
      : undefined;
  const canPose = () => inLobby() || editable() || !!activeHider()?.climbing;
  const canPaint = () => editable() || inLobby() || !!activeHider();
  // The authoritative paint revision, pose and facing for this player's own body.
  const ownSeq = () =>
    (v?.phase === "lobby"
      ? v.lobby.find((p) => p.id === id)?.seq
      : v?.dolls.find((d) => d.id === id)?.seq) ?? 0;
  const ownPose = () =>
    (v?.phase === "lobby"
      ? v.lobby.find((p) => p.id === id)?.pose
      : v?.dolls.find((d) => d.id === id)?.pose) ?? 0;
  const ownTurn = () =>
    (v?.phase === "lobby"
      ? v.lobby.find((p) => p.id === id)?.turn
      : v?.dolls.find((d) => d.id === id)?.turn) ?? 0;
  const seeking = () => v?.phase === "seek" && v.seeker === id;
  const canMove = () =>
    v?.phase === "lobby" || editable() || seeking() || !!activeHider();
  const training = () => v?.phase === "hide" && v.seeker === id && !v.solo;
  // Hiders (alive or caught) may look at where their teammates are hiding.
  const watchable = () =>
    (v?.phase === "hide" || v?.phase === "seek") &&
    !v.seekers.includes(id) &&
    v.dolls.some((d) => d.id === id)
      ? v.dolls.filter((d) => d.id !== id && !d.caught)
      : [];
  function watch(n: number) {
    const list = watchable();
    const next = n > 0 ? list[n - 1]?.id : undefined;
    look.watch = next && next !== look.watch ? next : "";
    if (look.watch) {
      ui.painting = look.painting = false;
      ui.poseMenu = false;
      keys.clear();
    }
  }
  function choose(c: number) {
    ui.color = c;
    ui.picker = false;
  }
  function saveColor(c = ui.color) {
    ui.recent = [c, ...ui.recent.filter((x) => x !== c)].slice(0, 8);
  }
  const keyboard = gameKeyboard(canvas);
  let prone = false,
    nextPaint = 0;
  let lobbyReturnLook: { yaw: number; pitch: number; zoom: number } | null = null;
  function reset() {
    look.yaw = 0;
    look.pitch = -0.15;
    look.zoom = 3.75;
    ui.fixed = false;
    ui.painting = false;
    look.painting = false;
    ui.poseMenu = false;
    look.replay = false;
    lobbyReturnLook = null;
  }
  function command(key: string, n = 0) {
    if (key === "menu-open" || key === "menu-close") {
      suspended = key === "menu-open";
      keys.clear();
      if (suspended) release();
      else capture();
      return;
    }
    if (key === "fullscreen") void keyboard.toggle();
    if (key === "mute") {
      ui.muted = audio.toggle();
      if (ui.muted) calls.stop();
    }
    if (key === "whistle" && activeHider() && !look.watch && !ui.painting)
      send({ type: "whistle" });
    if (suspended) return;
    if (key === "next" && v) {
      look.focus = (look.focus + 1) % v.dolls.length;
      reset();
    }
    if (key === "outline") look.outline = !look.outline;
    if (key === "replay") look.replay = !look.replay;
    if (key === "ready" || key === "again" || key === "lounge") {
      send({ type: key });
    }
    if (key === "fire" && training() && v) {
      const hit = target({ ...v.eye, ...look }, [practiceTarget]);
      ui.practice = hit ? "Trúng rồi!" : "Trượt rồi, thử lại";
      audio.play(hit ? "caught" : "splat");
      look.kick = ui.flash = performance.now() + 135;
    }
    if (key === "fire" && seeking() && v && !v.cool) {
      send({
        type: "fire",
        third: look.third,
        yaw: look.yaw,
        pitch: look.pitch,
        dx: 0,
        dz: 0,
      });
      audio.play("splat");
      look.kick = ui.flash = performance.now() + 135;
    }

    if (key === "switch" && v?.phase !== "lobby" && v?.phase !== "portal") {
      if (seeking() || training()) look.third = !look.third;
      else ui.fixed = !ui.fixed;
    }
    if (key === "focus") capture();
    if (key === "paint") {
      if (!canPaint()) return;
      ui.painting = !ui.painting;
      look.painting = ui.painting;
      ui.poseMenu = false;
      if (inLobby()) {
        if (ui.painting) {
          lobbyReturnLook = {
            yaw: look.yaw,
            pitch: look.pitch,
            zoom: look.zoom,
          };
          // Swing camera directly in front of the player's face in the Lobby instead of behind their back
          const seat = v?.lobby.find((p) => p.id === id);
          look.yaw = -(((seat?.turn ?? 2) * Math.PI) / 2);
          look.pitch = -0.14;
          look.zoom = 1.65;
        } else if (lobbyReturnLook) {
          look.yaw = lobbyReturnLook.yaw;
          look.pitch = lobbyReturnLook.pitch;
          look.zoom = lobbyReturnLook.zoom;
          lobbyReturnLook = null;
        } else {
          look.zoom = 3.75;
        }
      } else {
        look.zoom = ui.painting ? 1.06 : 3.75;
      }
      if (ui.painting) {
        release();
        send({ type: "move", dx: 0, dz: 0, yaw: look.yaw, pitch: look.pitch });
      } else {
        capture();
      }
      ui.picker = false;
      drawing = false;
      return;
    }
    if (canPaint()) {
      if (key === "sample") ui.picker = !ui.picker;
      if (key === "color") choose(n);
      if (key === "size") ui.size = Math.max(1, Math.min(80, Math.round(n)));
      if (key === "undo") ink.undo();
      if (key === "fill" || key === "clear") {
        if (key === "fill") saveColor();
        if (key === "clear") ink.clear();
        else ink.fill(ui.color);
      }
    }
    if (!canPose()) return;
    if (key === "stance") {
      send({ type: "stance", pose: n });
      audio.play("pose");
      ui.poseMenu = false;
      capture();
    }

    if (key === "rotate" || key === "pose") {
      send({ type: key });
      audio.play("pose");
    }
  }

  const locked = () => document.pointerLockElement === canvas;
  let fallback = false,
    resize = false,
    travel = 0,
    zooming = false;
  function capture(raw = true) {
    if (suspended) return;
    if (
      locked() ||
      ui.painting ||
      ui.poseMenu ||
      v?.phase === "end" ||
      v?.phase === "reveal"
    )
      return;
    if (!canvas.requestPointerLock) {
      fallback = true;
      return;
    }
    try {
      canvas
        .requestPointerLock(raw ? { unadjustedMovement: true } : undefined)
        ?.catch((err: DOMException) => {
          if (
            raw &&
            err.name === "NotSupportedError" &&
            !controller.signal.aborted
          )
            capture(false);
          else fallback = true;
        });
    } catch {
      fallback = true;
    }
  }
  function release() {
    if (locked()) document.exitPointerLock();
    fallback = false;
    keys.clear();
    up();
  }
  let sampledAt = -Infinity;
  function sample() {
    sampledAt = performance.now();
    const color = scene.pick(id, prevX, prevY, true);
    if (color >= 0 && color !== ui.color) {
      choose(color);
      audio.play("sample");
    }
  }
  function down(e: MouseEvent) {
    prevX = e.clientX;
    prevY = e.clientY;
    if (ui.poseMenu) {
      if (e.button === 0) wheelMenu.next();
      return;
    }
    if (ui.painting && canPaint()) {
      if (e.button === 1 || (e.altKey && e.button === 0)) {
        drag = true;
        return;
      }
      if (e.button === 2) {
        resize = !e.altKey;
        zooming = e.altKey;
        travel = 0;
        return;
      }
      if (keys.has("Space") || ui.picker) {
        sample();
        ui.picker = false;
        return;
      }
      saveColor();
      ink.remember();
      drawing = true;
      paint(prevX, prevY);
      audio.stroke("brush-loop");
      return;
    }
    if (v?.phase === "reveal") {
      drag = true;
      return;
    }
    if (!locked() && !fallback) {
      capture();
      return;
    }
    if (e.button === 2) command("switch");
    if (e.button === 0) command("fire");
  }
  function paint(x: number, y: number) {
    const me = v?.dolls.find((d) => d.id === id);
    ink.dab(
      scene.contact(id, x, y, ui.size),
      ui.color,
      ui.size,
      me ? activePose(me) : ownPose(),
    );
  }

  function move(e: MouseEvent) {
    const x = e.clientX,
      y = e.clientY;
    const dx = locked() ? e.movementX : x - prevX,
      dy = locked() ? e.movementY : y - prevY;
    if (ui.poseMenu) {
      if (locked()) wheelMenu.move(dx, dy);
      else {
        const rect = canvas.getBoundingClientRect();
        wheelMenu.move(
          x - rect.left - rect.width / 2,
          y - rect.top - rect.height / 2,
          true,
        );
      }
      return;
    }
    if (keys.has("KeyT") && canPose() && !ui.painting) {
      facing = (((facing + dx * 0.008) % 4) + 4) % 4;
      turnDrag = true;
      prevX = x;
      prevY = y;
      return;
    }
    if (ui.painting && keys.has("Space")) {
      prevX = x;
      prevY = y;
      if (performance.now() - sampledAt > 32) sample();
      return;
    }
    if (resize) {
      travel += dx;
      if (Math.abs(travel) >= 2) {
        ui.size = Math.max(1, Math.min(80, ui.size + Math.trunc(travel / 2)));
        travel = 0;
      }
    } else if (zooming) zoom(dx * 0.008);
    else if (drawing && canPaint()) {
      const count = Math.min(14, Math.ceil(Math.hypot(dx, dy) / 5));
      for (let i = 1; i <= count; i++)
        paint(prevX + (dx * i) / count, prevY + (dy * i) / count);
      if (count) audio.stroke("brush-loop");
    } else if (drag || (!ui.fixed && (locked() || fallback) && !ui.painting)) {
      look.replay = false;
      const speed = drag ? 0.006 : 0.003;
      look.yaw = (look.yaw + dx * speed) % (Math.PI * 2);
      look.pitch = Math.max(
        -1.38,
        Math.min(1.38, look.pitch - dy * speed * 0.88),
      );
    }
    prevX = x;
    prevY = y;
  }
  function up() {
    if (drawing) audio.stop("brush-loop");
    drag = drawing = resize = zooming = false;
  }
  function zoom(delta: number) {
    look.zoom = Math.max(0.68, Math.min(5, look.zoom + delta));
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    if (ui.poseMenu) {
      wheelMenu.next(Math.sign(e.deltaY));
      return;
    }
    zoom(Math.sign(e.deltaY) * 0.18);
  }
  let jumpTap = false;
  let facing = 0,
    turnDrag = false;
  function keydown(e: KeyboardEvent) {
    if (suspended) return;
    if (
      e.altKey ||
      e.metaKey ||
      (typeof Element !== "undefined" &&
        e.target instanceof Element &&
        e.target.matches(
          'input[type="text"],select,textarea,[contenteditable=true]',
        ))
    )
      return;
    if (e.ctrlKey && keyboard.active && /^Key[WASDRFTZ]$/.test(e.code))
      e.preventDefault();
    if (e.code === "KeyX" && !e.repeat && seeking()) prone = !prone;
    if (e.code === "Space" || (e.code === "KeyZ" && e.ctrlKey))
      e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "KeyT" && canPose() && !ui.painting) {
      facing = ownTurn();
      turnDrag = false;
      return;
    }
    if ((e.code === "ControlLeft" || e.code === "ControlRight") && !e.repeat) {
      e.preventDefault();
      if (locked()) release();
      else capture();
      return;
    }
    if (e.code === "Space") {
      if (ui.painting) sample();
      else jumpTap = true;
      return;
    }
    if (e.code === "KeyR" && canPose()) {
      ui.poseMenu = true;
      wheelMenu.open(ownPose());
      up();
      return;
    }
    if (v && e.code === "Enter" && (editable() || v.phase === "reveal")) {
      if (!editable() || ink.seq === v.dolls.find((d) => d.id === id)?.seq)
        command("ready");
      return;
    }
    if (/^Digit[0-9]$/.test(e.code) && !ui.painting && watchable().length) {
      watch(Number(e.code.slice(5)));
      return;
    }
    if (e.code === "Escape") {
      look.watch = "";
      ui.painting = look.painting = false;
      if (inLobby() && lobbyReturnLook) {
        look.yaw = lobbyReturnLook.yaw;
        look.pitch = lobbyReturnLook.pitch;
        look.zoom = lobbyReturnLook.zoom;
        lobbyReturnLook = null;
      } else {
        look.zoom = 3.75;
      }
      release();
      ui.poseMenu = false;
      return;
    }

    const hot: Record<string, string> = {
      KeyF: "paint",
      KeyR: "pose",

      KeyM: "mute",
      KeyZ: "undo",
      KeyQ: ui.painting ? "sample" : "whistle",

      Escape: ui.painting ? "paint" : "",
    };
    command(hot[e.code]);
  }
  const controller = new AbortController(),
    opts = { signal: controller.signal };
  window.addEventListener("keydown", calls.unlock, opts);
  window.addEventListener("pointerdown", calls.unlock, opts);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), opts);

  canvas.addEventListener("mousedown", down, opts);
  window.addEventListener(
    "mousedown",
    (e) => {
      if (ui.poseMenu && e.target !== canvas && e.button === 0) {
        e.preventDefault();
        wheelMenu.next();
      }
    },
    opts,
  );
  document.addEventListener("mousemove", move, opts);
  window.addEventListener("mouseup", up, opts);
  document.addEventListener(
    "pointerlockchange",
    () => {
      if (!locked()) {
        keys.clear();
        up();
      }
    },
    opts,
  );
  canvas.addEventListener("wheel", wheel, { ...opts, passive: false });
  window.addEventListener("keydown", keydown, opts);
  window.addEventListener(
    "keyup",
    (e) => {
      if (e.code === "KeyT" && keys.has("KeyT") && !turnDrag) command("rotate");
      keys.delete(e.code);
      if (e.code === "KeyR" && ui.poseMenu) {
        ui.poseMenu = false;
        command("stance", wheelMenu.selection);
      }
    },
    opts,
  );
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      ui.poseMenu = false;
      up();
    },
    opts,
  );
  function update(next: View) {
    if (next.matchId !== v?.matchId) {
      ink.reset();
      sender.reset();
      keys.clear();
      nextPaint = 0;
      prone = false;
      ui.seq = 0;
      ui.practice = "";
      look.focus = 0;
      look.kick = 0;
      v = undefined;
    }
    if (next.phase !== v?.phase) {
      reset();
      look.watch = "";
      if (next.phase === "lobby") look.pitch = -0.44;
      if (next.phase === "portal") {
        sender.reset();
        keys.clear();
        audio.play("pose");
      }
      jumpTap = false;
      if (["reveal", "end"].includes(next.phase)) release();
      up();
      if (["seek", "hide", "reveal"].includes(next.phase))
        audio.play(next.phase);
      if (next.phase === "end")
        audio.play(
          (next.hits === next.dolls.length) === next.seekers.includes(id)
            ? "win"
            : "lose",
        );
    }
    if (v && next.hits > v.hits) audio.play("caught");
    if (next.hint && !v?.hint) audio.play("whistle");
    if (
      v &&
      next.phase === v.phase &&
      next.phase !== "portal" &&
      next.time <= 5 &&
      next.time > 0 &&
      Math.ceil(next.time) !== Math.ceil(v.time)
    )
      audio.play("tick");
    if (v && next.phase === v.phase) {
      const moving = (frame: View) =>
        frame.phase === "seek" && frame.seeker === id
          ? frame.eye
          : frame.dolls.find((d) => d.id === id);
      const before = moving(v),
        after = moving(next);
      if (before && after && after.vy > 2 && before.vy <= 0) audio.play("jump");
    }
    if (next.phase === "seek") {
      const ear = next.dolls.find((d) => d.id === (look.watch || id));
      calls.listen(
        (!look.watch && next.seekers.includes(id)) || !ear
          ? { ...next.eye, y: next.eye.y + 1.1 }
          : { ...ear, y: ear.y + 0.6 },
        look.yaw,
      );
      if (!ui.muted)
        for (const d of next.dolls) {
          if (
            d.whistle &&
            d.whistle.at - next.time < 1 &&
            v?.dolls.find((old) => old.id === d.id)?.whistle?.at !==
              d.whistle.at
          )
            void calls.play(d.whistle);
        }
    } else if (v?.phase === "seek") calls.stop();
    v = next;
    if (look.watch && !watchable().some((d) => d.id === look.watch))
      look.watch = "";
    if (!canPaint()) {
      if (ui.painting) look.zoom = 3.75;
      ui.painting = look.painting = false;
      ui.poseMenu = false;
    }
  }
  let previousPoll = 0;
  function poll(now: number) {
    if (suspended) return;
    const dt = Math.min(0.08, Math.max(0, (now - previousPoll) / 1000));
    previousPoll = now;
    if (!v) return;
    if (canPose() && turnDrag) {
      send({ type: "face", turn: facing });
      if (!keys.has("KeyT")) turnDrag = false;
    }
    if (now >= nextPaint && canPaint() && ink.seq > ownSeq()) {
      const packet = sender.send(ink.skin, ink.seq, ownSeq(), v.upload);
      if (packet) send(packet);
      nextPaint = now + 130;
    }
    if (canMove() && !ui.painting && !look.watch) {
      const k = (a: string, b: string) =>
        Number(keys.has(a)) - Number(keys.has(b));
      const x = k("KeyD", "KeyA"),
        z = k("KeyW", "KeyS"),
        len = Math.max(1, Math.hypot(x, z));
      look.yaw += k("ArrowRight", "ArrowLeft") * dt * 2.4;
      const c = Math.cos(look.yaw) / len,
        s = Math.sin(look.yaw) / len;
      send({
        type: "move",
        jump: jumpTap || keys.has("Space"),
        prone,
        crouch:
          keys.has("KeyV") ||
          (keyboard.active &&
            (keys.has("ControlLeft") || keys.has("ControlRight"))),
        run: keys.has("ShiftLeft") || keys.has("ShiftRight"),
        third: look.third,
        dx: c * x + s * z,
        dz: s * x - c * z,
        yaw: look.yaw,
        pitch: look.pitch,
      });
      jumpTap = false;
    }
  }
  function status() {
    return {
      ...ui,
      keyboard: keyboard.status,
      page: wheelMenu.page,
      selection: wheelMenu.selection,
      locked: locked() || fallback,
      third: look.third,
      flash: Number(performance.now() < ui.flash),
      seq: ink.seq,
      focus: look.focus,
      outline: look.outline,
      replay: look.replay,
      watch: look.watch,
      saved: ink.seq === ownSeq(),
      watchable: watchable().map((d) => d.id),
    };
  }
  return {
    suspend(value: boolean) {
      suspended = value;
      keys.clear();
      if (value) release();
      else capture();
    },
    ink,
    look,
    command,
    update,
    poll,
    footsteps: footsteps(id, audio.play),
    status,
    brushPreview() {
      if (!ui.painting || ui.poseMenu || ui.picker || keys.has("Space") || drag)
        return;
      const slider = !canvas.matches(":hover");
      if (
        slider &&
        !canvas.parentElement?.querySelector(
          "[data-brush-size]:is(:hover,:active,:focus-visible)",
        )
      )
        return;
      const rect = canvas.getBoundingClientRect();
      const x = slider ? rect.width / 2 : prevX - rect.left;
      const y = slider ? rect.height / 2 : prevY - rect.top;
      const diameter = scene.brushDiameter(
        id,
        rect.left + x,
        rect.top + y,
        ui.size,
      );
      if (diameter > 0) return { x, y, diameter };
    },
    dispose() {
      release();
      calls.dispose();
      keyboard.dispose();
      controller.abort();
      audio.dispose();
    },
  };
}
export type Status = ReturnType<ReturnType<typeof controls>["status"]>;
