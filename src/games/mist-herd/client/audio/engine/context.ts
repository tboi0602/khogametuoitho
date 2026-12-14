export function audioContext() {
  if (!window.AudioContext) return;
  let ctx: AudioContext;
  try {
    ctx = new AudioContext({ latencyHint: "interactive" });
  } catch {
    return;
  }
  let closed = false,
    unlocked = false;
  function resume() {
    if (closed || document.hidden || ctx.state === "running") return;
    void ctx.resume().catch(() => {});
  }
  function gesture() {
    unlocked = true;
    resume();
  }
  function visible() {
    if (document.hidden) {
      void ctx.suspend().catch(() => {});
    } else if (unlocked) resume();
  }
  function interrupted() {
    if (String(ctx.state) === "interrupted" && unlocked) resume();
  }
  const inputs = ["pointerdown", "touchend", "keydown"];
  inputs.forEach((e) => window.addEventListener(e, gesture));
  document.addEventListener("visibilitychange", visible);
  ctx.addEventListener("statechange", interrupted);
  if (document.hidden) visible();
  else if (navigator.userActivation?.hasBeenActive || ctx.state === "running")
    gesture();
  return {
    ctx,
    dispose() {
      closed = true;
      inputs.forEach((e) => window.removeEventListener(e, gesture));
      document.removeEventListener("visibilitychange", visible);
      ctx.removeEventListener("statechange", interrupted);
      void ctx.close().catch(() => {});
    },
  };
}
