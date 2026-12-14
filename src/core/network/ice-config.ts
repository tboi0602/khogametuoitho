/** Validate the provider response before passing it into WebRTC. */
export function parseIceServers(raw: unknown): RTCIceServer[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) return null;
  const servers: RTCIceServer[] = [];
  let hasTurn = false;
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const urls = typeof item.urls === "string" ? [item.urls] : item.urls;
    if (!Array.isArray(urls) || !urls.length || !urls.every((url) => typeof url === "string" && /^(stun|stuns|turn|turns):[^\s]+$/i.test(url))) return null;
    const turn = urls.some((url: string) => /^turns?:/i.test(url));
    if (turn && (typeof item.username !== "string" || !item.username || typeof item.credential !== "string" || !item.credential)) return null;
    hasTurn ||= turn;
    servers.push({ urls, ...(turn ? { username: item.username, credential: item.credential } : {}) });
  }
  return hasTurn ? servers : null;
}

export async function loadRtcConfiguration(signal?: AbortSignal): Promise<RTCConfiguration & { directOnly?: boolean }> {
  const response = await fetch("/api/ice-servers/", {
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8_000)]) : AbortSignal.timeout(8_000),
  });
  // Static previews have no Worker route. Never mask production or budget errors.
  if (response.status === 404 && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) {
    if (new URLSearchParams(window.location.search).get("relay") === "1") {
      throw new Error("Bản chạy trên máy thiếu API TURN. Cần chạy Cloudflare Worker để thử chế độ relay.");
    }
    return { directOnly: true, iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }], iceTransportPolicy: "all" };
  }
  if (response.status === 503) {
    const failure = await response.clone().json().catch(() => null) as { error?: string } | null;
    if (failure?.error === "TURN_BUDGET_EXCEEDED") {
      throw new Error("Chơi online đang tạm dừng vì đã đạt giới hạn dung lượng tháng này. Bạn vẫn có thể chơi cùng máy.");
    }
    if (failure?.error === "TURN_BUDGET_UNAVAILABLE") {
      throw new Error("Chơi online tạm dừng vì chưa kiểm tra được hạn mức kết nối. Hãy thử lại sau; bạn vẫn có thể chơi cùng máy.");
    }
  }
  if (!response.ok) throw new Error("Dịch vụ kết nối khác mạng chưa sẵn sàng. Hãy thử lại sau hoặc báo chủ website kiểm tra cấu hình TURN.");
  const data: unknown = await response.json();
  const iceServers = parseIceServers((data as { iceServers?: unknown })?.iceServers);
  if (!iceServers) throw new Error("Cấu hình TURN không hợp lệ. Hãy báo chủ website kiểm tra dịch vụ kết nối.");
  return {
    iceServers,
    // Diagnostic mode must be enabled independently on both browsers.
    iceTransportPolicy: new URLSearchParams(window.location.search).get("relay") === "1" ? "relay" : "all",
  };
}
