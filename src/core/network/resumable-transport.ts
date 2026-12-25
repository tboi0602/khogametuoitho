import type { Transport, TransportStatus } from "./transport";

/** How long a guest keeps trying before the room is reported lost. */
export const RESUME_WINDOW_MS = 60_000;
const ATTEMPT_MS = 12_000;
const DELAYS_MS = [0, 1000, 2000, 3000];
const LOST = "Mất kết nối tới chủ phòng quá lâu. Kiểm tra mạng và vào lại phòng.";

const typeOf = (message: unknown) => message && typeof message === "object" && "type" in message ? message.type : undefined;

/**
 * A guest channel that replaces itself after a drop. Subscribers keep the same
 * object, so a running game stays mounted and only asks for a fresh state.
 * Until the host first says WELCOME it behaves exactly like the channel inside.
 */
export function createResumableTransport(first: Transport, options: {
  /** Open a new channel to the same host. */
  dial(signal: AbortSignal): Promise<Transport>;
  /** The message that reclaims the seat once the new channel opens. */
  hello(): unknown;
}): Transport {
  const messages = new Set<(message: unknown) => void>();
  const statuses = new Set<(status: TransportStatus) => void>();
  const links = new Set<(up: boolean) => void>();
  let inner: Transport | undefined;
  let detach: Array<() => void> = [];
  let welcomed = false, up = true;
  let ended: "closed" | "error" | undefined;
  let generation = 0, tries = 0, deadline = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let limit: ReturnType<typeof setTimeout> | undefined;
  let attempt: AbortController | undefined;

  const link = (value: boolean) => links.forEach((listener) => listener(value));
  const status = (value: TransportStatus) => statuses.forEach((listener) => listener(value));

  function drop() {
    detach.forEach((stop) => stop());
    detach = [];
    const channel = inner;
    inner = undefined;
    channel?.close();
  }
  function stopTimers() {
    clearTimeout(retry);
    clearTimeout(limit);
    retry = limit = undefined;
    attempt?.abort();
    attempt = undefined;
    generation++;
  }
  function schedule() {
    retry = setTimeout(dial, DELAYS_MS[Math.min(tries++, DELAYS_MS.length - 1)]);
  }
  function fail(id: number) {
    if (id !== generation || up || ended) return;
    stopTimers();
    drop();
    schedule();
  }
  function dial() {
    retry = undefined;
    if (Date.now() > deadline) {
      stopTimers();
      drop();
      ended = "error";
      unwatch();
      status("error");
      return;
    }
    const id = generation;
    const controller = attempt = new AbortController();
    limit = setTimeout(() => fail(id), ATTEMPT_MS);
    options.dial(controller.signal).then((next) => {
      if (id !== generation) return next.close();
      attach(next);
    }, () => fail(id));
  }
  function attach(channel: Transport) {
    inner = channel;
    const current = () => inner === channel && !ended;
    detach.push(channel.subscribe((message) => {
      if (!current()) return;
      const welcome = typeOf(message) === "WELCOME";
      const resumed = welcome && !up;
      if (welcome) welcomed = true;
      if (resumed) {
        up = true;
        clearTimeout(limit);
        attempt = undefined;
      }
      messages.forEach((listener) => listener(message));
      // After the listeners, so the room is current when a game asks to resync.
      if (resumed && !ended) link(true);
    }));
    if (channel.subscribeLink) detach.push(channel.subscribeLink((value) => { if (current() && up) link(value); }));
    detach.push(channel.subscribeStatus((value) => {
      // The first call can arrive before `inner` settles; compare by channel.
      if (inner !== channel || ended) return;
      if (!welcomed) return status(value);
      if (value === "connected" && !up) return channel.send(options.hello());
      if (value !== "closed" && value !== "error") return;
      if (!up) return fail(generation);
      up = false;
      tries = 0;
      deadline = Date.now() + RESUME_WINDOW_MS;
      generation++;
      drop();
      link(false);
      schedule();
    }));
  }

  // Coming back online or to the tab is the best moment to try again.
  function wake() {
    if (up || ended || (typeof document !== "undefined" && document.visibilityState === "hidden")) return;
    deadline = Date.now() + RESUME_WINDOW_MS;
    tries = 0;
    if (retry === undefined) return;
    clearTimeout(retry);
    dial();
  }
  function unwatch() {
    if (typeof window !== "undefined") window.removeEventListener("online", wake);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", wake);
  }
  if (typeof window !== "undefined") window.addEventListener("online", wake);
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", wake);
  attach(first);

  return {
    get status() { return ended ?? (welcomed ? "connected" : inner?.status ?? "closed"); },
    get errorMessage() { return ended === "error" ? LOST : inner?.errorMessage; },
    send(message) { if (up) inner?.send(message); },
    health: async () => up ? inner?.health?.() : undefined,
    subscribe(listener) { messages.add(listener); return () => { messages.delete(listener); }; },
    subscribeStatus(listener) { statuses.add(listener); listener(this.status); return () => { statuses.delete(listener); }; },
    subscribeLink(listener) { links.add(listener); return () => { links.delete(listener); }; },
    close() {
      messages.clear();
      statuses.clear();
      links.clear();
      ended = "closed";
      unwatch();
      stopTimers();
      drop();
    },
  };
}
