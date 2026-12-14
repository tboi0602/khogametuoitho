import { afterEach, expect, it, vi } from "vitest";
import { stadium } from "./stadium";

afterEach(() => vi.unstubAllGlobals());

it("plays a single crowd loop, separates skills and layers the final goal before the fanfare", async () => {
  const starts: [string, number][] = [];
  const close = vi.fn();
  const stop = vi.fn();
  const param = () => ({ value: 0, cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() });
  class Context {
    currentTime = 0;
    state = "running";
    close = close;
    createGain = () => ({ gain: param(), connect: (next: unknown) => next });
    createDynamicsCompressor = () => ({
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
      connect: vi.fn(),
    });
    decodeAudioData = (url: string) => url;
    createBufferSource = () => ({
      buffer: "",
      playbackRate: param(),
      connect: (next: unknown) => next,
      start(time: number) {
        starts.push([this.buffer, time]);
      },
      stop,
    });
  }
  vi.stubGlobal("window", { AudioContext: Context });
  vi.stubGlobal("AudioContext", Context);
  vi.stubGlobal("fetch", async (url: string) => ({
    ok: true,
    arrayBuffer: () => url.split("/").at(-1),
  }));
  const sound = stadium();
  await vi.waitFor(() => expect(starts).toEqual([["stands.mp3", 0]]));
  sound.play(["focus", "star"]);
  sound.mute(true);
  expect(stop).toHaveBeenCalledTimes(2);
  sound.play(["goal", "kick"]);
  sound.mute(false);
  sound.play(["bounce", "bounce", "kick"]);
  sound.play(["ice", "bolt", "goal", "victory"]);
  sound.play(["victory"]);
  expect(starts.map(([name]) => name)).toEqual([
    "stands.mp3",
    "focus.mp3",
    "fire.mp3",
    "bounce.mp3",
    "kick.mp3",
    "ice.mp3",
    "bolt.mp3",
    "call.mp3",
    "roar.mp3",
    "victory.mp3",
  ]);
  expect(starts.at(-1)![1]).toBeGreaterThan(starts.at(-2)![1]);
  sound.dispose();
  expect(close).toHaveBeenCalledOnce();
});
