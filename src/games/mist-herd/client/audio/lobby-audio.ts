import { audioContext } from "./engine/context";
import { buses } from "./engine/buses";
import { readLevels } from "./engine/settings";
import { score } from "./score";

const LOBBY_MUTE_KEY = "kgt:mist-herd:lobby-muted";

export function readLobbyMuted(): boolean {
  try {
    return localStorage.getItem(LOBBY_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveLobbyMuted(muted: boolean): void {
  try {
    localStorage.setItem(LOBBY_MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Storage unavailable
  }
}

/**
 * Plays the gentle cabin/woodland theme while waiting in the Mist Herd lobby.
 * Automatically unlocks on the first user gesture and cleans up on unmount.
 */
export function lobbyAudio() {
  const context = audioContext();
  if (!context) return;
  const { ctx } = context;
  const abort = new AbortController();
  const bus = buses(ctx);
  const music = score(ctx, bus.music, abort.signal);
  bus.levels(readLevels());

  let muted = readLobbyMuted();
  bus.mute(muted);

  const startIfRunning = () => {
    if (ctx.state === "running" && !document.hidden && !muted) {
      music.scene("hearth");
    }
  };

  ctx.addEventListener("statechange", startIfRunning);
  startIfRunning();

  return {
    mute(next: boolean) {
      muted = next;
      saveLobbyMuted(next);
      bus.mute(next);
      if (!next) {
        if (ctx.state !== "running") void ctx.resume().catch(() => {});
        music.scene("hearth");
      }
    },
    dispose() {
      ctx.removeEventListener("statechange", startIfRunning);
      abort.abort();
      music.dispose();
      context.dispose();
    },
  };
}
