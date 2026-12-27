export const PLAYER_NAME_KEY = "kgt-player-name";
const CHANGE_EVENT = "kgt-player-name-change";

export function cleanPlayerName(raw: string): string {
  return raw.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
}

export function readPlayerName(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writePlayerName(raw: string): string {
  const cleaned = cleanPlayerName(raw);
  if (typeof window === "undefined") return cleaned;
  try {
    if (cleaned) localStorage.setItem(PLAYER_NAME_KEY, cleaned);
    else localStorage.removeItem(PLAYER_NAME_KEY);
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: cleaned }));
  } catch {
    /* Storage may be disabled. */
  }
  return cleaned;
}

export function subscribePlayerName(listener: (name: string) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onCustom = (event: Event) => {
    listener(typeof (event as CustomEvent<string>).detail === "string" ? (event as CustomEvent<string>).detail : readPlayerName());
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === PLAYER_NAME_KEY) listener(event.newValue ?? "");
  };
  window.addEventListener(CHANGE_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
