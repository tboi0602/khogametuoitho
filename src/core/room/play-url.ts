export type PlayIntent = "choose" | "local" | "create" | "join";
export function readPlayIntent(params: URLSearchParams, supportsLocal = true): PlayIntent {
  const mode = params.get("mode");
  if (mode === "local" && !supportsLocal) return params.get("room") ? "join" : "choose";
  if (mode === "local" || mode === "create" || mode === "join") return mode;
  return params.get("room") ? "join" : "choose";
}
export function playUrl(game: string, mode: PlayIntent, step = "setup", room?: string) {
  const params = new URLSearchParams({ game });
  if (mode !== "choose") params.set("mode", mode);
  if (step !== "setup") params.set("step", step);
  if (room && mode === "join") params.set("room", room);
  if (room && (step === "lobby" || step === "game")) params.set("room", room);
  return `/play/?${params}`;
}
