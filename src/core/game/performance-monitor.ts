let graphics = "";
export function graphicsStats(line: string) { graphics = line; }
type Counters = { raw: number; encoded: number; buffered: number; replaced: number; received: number };
let counters: Counters | undefined;
const peers = new Set<RTCPeerConnection>();
export function trackConnection(peer: RTCPeerConnection) {
  if (counters && peer) peers.add(peer);
  return () => peers.delete(peer);
}
export function recordSnapshot(raw: number, encoded: number, buffered: number, replaced: boolean) {
  if (!counters) return;
  counters.raw += raw;
  counters.encoded += encoded;
  counters.buffered = Math.max(counters.buffered, buffered);
  if (replaced) counters.replaced++;
}
export function recordIncoming(bytes: number) {
  if (counters) counters.received += bytes;
}

// Opt-in, local-only diagnostics. No game payloads or player identifiers.
export function monitorPerformance() {
  const panel = document.createElement("output");
  panel.setAttribute("aria-live", "off");
  panel.style.cssText = "position:fixed;top:0;left:0;z-index:2147483647;background:#000c;color:#aefed0;padding:4px 8px;font:12px monospace;pointer-events:none;white-space:pre-wrap;max-width:100vw";
  document.body.append(panel);
  const reset = () => ({raw:0, encoded:0, buffered:0, replaced:0, received:0});
  counters = reset();
  let start = performance.now(), last = start, raf = 0;
  let input = 0, delay = 0, longTaskMs = 0;
  let network = "";
  const previous = new WeakMap<RTCPeerConnection, number>();
  const sampleNetwork = async () => {
    let maxRtt = -1, maxChange = 0;
    let route = "";
    await Promise.all([...peers].map(async peer => {
      const report = await peer.getStats().catch(() => null);
      report?.forEach(stat => {
        if (stat.type !== "candidate-pair" || !stat.nominated || typeof stat.currentRoundTripTime !== "number") return;
        const ms = Math.round(stat.currentRoundTripTime * 1000);
        if (ms > maxRtt) {
          maxRtt = ms;
          const local = report?.get(stat.localCandidateId);
          const remote = report?.get(stat.remoteCandidateId);
          const relay = [local, remote].find(candidate => candidate?.candidateType === "relay");
          route = relay ? " · TURN" : local && remote ? " · P2P" : "";
          const protocol = local?.relayProtocol ?? local?.protocol;
          if (protocol) route += " " + protocol.toUpperCase();
        }
        maxChange = Math.max(maxChange, Math.abs(ms - (previous.get(peer) ?? ms)));
        previous.set(peer, ms);
      });
    }));
    network = maxRtt < 0 ? "" : " · ICE RTT " + maxRtt + " ms · Δ " + maxChange + " ms" + route;
  };
  const timer = window.setInterval(sampleNetwork, 2000);
  const tasks = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) longTaskMs += entry.duration;
  });
  if (PerformanceObserver.supportedEntryTypes.includes("longtask")) tasks.observe({ type: "longtask" });
  const frames: number[] = [];
  const mark = (event: Event) => { if (!input) input = event.timeStamp; };
  const tick = (now: number) => {
    if (now > last) frames.push(now - last);
    last = now;
    if (input) { delay = Math.max(delay, performance.now() - input); input = 0; }
    if (now - start >= 1000 && counters) {
      frames.sort((a,b) => a-b);
      const percentile = (p: number) => Math.round(frames[Math.floor(frames.length*p)] ?? 0);
      const {raw, encoded, buffered, replaced, received} = counters;
      const heap = (performance as Performance & {memory?: {usedJSHeapSize:number}}).memory;
      const elapsed = now-start;
      panel.textContent = [
        Math.round(frames.length*1000/elapsed)+" FPS · P95/P99 "+percentile(.95)+"/"+percentile(.99)+" ms · input→RAF "+Math.round(delay)+" ms",
        "Snapshot "+Math.round(raw/elapsed)+"→"+Math.round(encoded/elapsed)+" kB/s · RX "+Math.round(received/elapsed)+" kB/s",
        "Queue "+buffered+" B · skipped "+replaced+(heap ? " · heap "+Math.round(heap.usedJSHeapSize/1048576)+" MiB" : ""),
        "Long tasks "+Math.round(longTaskMs)+" ms"+network,
        ...(graphics ? [graphics] : []),
      ].join("\n");
      start = now;
      frames.length = delay = longTaskMs = 0;
      counters = reset();
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  window.addEventListener("keydown", mark, true);
  window.addEventListener("pointerdown", mark, true);
  return () => {
    window.clearInterval(timer);
    peers.clear();
    tasks.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", mark, true);
    window.removeEventListener("pointerdown", mark, true);
    counters = undefined;
    panel.remove();
  };
}
