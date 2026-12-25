export function controls(
  canvas: HTMLCanvasElement,
  keys: Set<string>,
  onFree: (free: boolean, menu?: boolean) => void,
  onZoom?: (zoom: number) => void,
) {
  let yaw = 0,
    pitch = -0.045,
    active = true,
    cinematic = false,
    free = false,
    holding = false,
    scoping = false,
    released = false;
  const fine = window.matchMedia("(pointer:fine)").matches;
  const taps = new Set<string>();
  let lastF = false;
  let zoom = 2,
    scroll = 0,
    canZoom = false;
  function setZoom(next: number) {
    if (zoom === next) return;
    zoom = next;
    onZoom?.(zoom);
  }
  function scope(value: boolean) {
    if (value === scoping) return;
    scoping = value;
    scroll = 0;
    setZoom(2);
  }
  function wheel(e: WheelEvent) {
    if (
      !active ||
      free ||
      cinematic ||
      !scoping ||
      !canZoom ||
      e.ctrlKey ||
      !e.deltaY
    )
      return;
    e.preventDefault();
    scroll -= e.deltaMode === 0 ? e.deltaY : Math.sign(e.deltaY) * 100;
    if (Math.abs(scroll) < 50) return;
    setZoom(Math.max(2, Math.min(8, zoom + Math.sign(scroll))));
    scroll = 0;
  }
  function reset() {
    lastF = false;
    keys.clear();
    taps.clear();
    holding = released = false;
    scope(false);
  }
  function sync() {
    if (!active) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      return;
    }
    free = fine && document.pointerLockElement !== canvas;
    if (free) reset();
    onFree(free);
  }
  // Embedded browsers may deny pointer lock even after a user gesture.
  // Keep relative movement and actions available within the canvas.
  function fallback() {
    if (!active) return;
    free = false;
    onFree(false);
  }
  function lock() {
    if (!active || !fine || document.pointerLockElement === canvas) return;
    if (!canvas.requestPointerLock) {
      fallback();
      return;
    }
    try {
      canvas.requestPointerLock()?.catch(fallback);
    } catch {
      fallback();
    }
  }
  function unlock() {
    reset();
    free = true;
    onFree(true, true);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  function key(e: KeyboardEvent) {
    if (!active) return;
    if (e.code === "ControlLeft" || e.code === "ControlRight") {
      if (e.type === "keydown" && !e.repeat) {
        if (free) lock();
        else unlock();
      }
      return;
    }
    if (e.target instanceof HTMLButtonElement && e.code === "Space") return;
    if (e.code === "Space") e.preventDefault();
    if (e.type === "keydown") {
      keys.add(e.code);
      if (!e.repeat) taps.add(e.code);
    } else keys.delete(e.code);
  }
  function down(e: PointerEvent) {
    if (!active) return;
    if (e.pointerType === "touch") {
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (fine && free) {
      lock();
      return;
    }
    if (fine && document.pointerLockElement !== canvas) lock();
    if (e.button === 0) holding = true;
    if (e.button === 2) scope(true);
  }
  function up(e: PointerEvent) {
    if (e.button === 0 && holding) {
      released = true;
      holding = false;
    }
    if (e.button === 2) scope(false);
  }
  // Pointer events report only the first press and last release in a mouse chord.
  function chord(e: MouseEvent) {
    if (!active || free) return;
    if (e.button === 2) {
      scope(e.type === "mousedown");
      if (scoping) holding = released = false;
    }
    if (e.button === 0 && e.type === "mouseup" && holding) {
      released = !scoping;
      holding = false;
    }
  }
  function move(e: MouseEvent) {
    const touch = e instanceof PointerEvent && e.pointerType === "touch";
    if (
      !active ||
      cinematic ||
      (!touch && (e.type === "pointermove" || free)) ||
      (touch && !canvas.hasPointerCapture(e.pointerId))
    )
      return;
    const sensitivity =
      scoping && canZoom ? 0.003 / zoom : touch ? 0.006 : 0.003;
    yaw += e.movementX * sensitivity;
    pitch = Math.max(
      -1.14,
      Math.min(0.95, pitch - e.movementY * sensitivity * 0.88),
    );
  }
  function release() {
    active = false;
    reset();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  window.addEventListener("keydown", key, opts);
  window.addEventListener("keyup", key, opts);
  window.addEventListener("blur", reset, opts);
  window.addEventListener("pointerup", up, opts);
  canvas.addEventListener("wheel", wheel, { ...opts, passive: false });
  canvas.addEventListener("mousedown", chord, opts);
  window.addEventListener("mouseup", chord, opts);
  canvas.addEventListener("pointerdown", down, opts);
  canvas.addEventListener("pointermove", move, opts);
  canvas.addEventListener("mousemove", move, opts);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), opts);
  document.addEventListener("pointerlockchange", sync, opts);
  document.addEventListener("pointerlockerror", fallback, opts);
  sync();
  if (navigator.userActivation?.isActive) lock();
  const look = (hunter: boolean) => ({
    yaw: yaw + (hunter ? Math.PI : 0),
    pitch: hunter ? Math.max(-1.2, pitch - 0.1) : pitch,
  });
  const held = (...codes: string[]) => Number(codes.some((c) => keys.has(c)));
  const tapped = (key: string) => taps.has(key) || keys.delete("tap:" + key);

  return {
    reset,
    get zoom() {
      return zoom;
    },
    lock,
    unlock,
    release,
    update(dt: number, hunter = false, changing = false) {
      if (changing !== cinematic) {
        cinematic = changing;
        reset();
      }
      if (cinematic) return look(hunter);
      yaw += (held("ArrowRight") - held("ArrowLeft")) * dt * 2.45;
      yaw %= Math.PI * 2;
      return look(hunter);
    },
    /** Held movement only. Unlike `read`, it consumes no key taps. */
    movement(hunter: boolean) {
      return {
        yaw: look(hunter).yaw,
        forward: held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"),
        side: held("KeyD") - held("KeyA"),
        run: !!held("ShiftLeft", "ShiftRight"),
      };
    },
    read(hunter: boolean, night: boolean) {
      canZoom = hunter && !night;
      const f = !!held("KeyF"),
        tapF = tapped("KeyF"),
        interact = tapped("KeyE");
      const use = night
        ? holding || released || f || tapF
        : hunter
          ? !scoping && (released || (!f && (lastF || tapF)))
          : interact || !!held("KeyE");
      const input = {
        ...look(hunter),
        use,
        aim: hunter && !night && scoping,
        draw: !scoping && (holding || f),
        door: interact,
        dash: tapped("KeyR"),
        jump: tapped("Space") || !!held("Space"),
        call: tapped("KeyQ"),
        forward: held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"),
        side: held("KeyD") - held("KeyA"),
        run: !!held("ShiftLeft", "ShiftRight"),
      };
      lastF = f && !scoping;
      released = false;
      taps.clear();
      return input;
    },
    dispose() {
      abort.abort();
      release();
    },
  };
}
