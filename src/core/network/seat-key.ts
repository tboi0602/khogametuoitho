// The browser's own seat token for the room it is in. It lets a page that was
// reloaded or reopened take its server seat back.
let token: string | undefined;

export function holdSeat(value: string | undefined) {
  token = value;
}

/** A socket key tied to this seat and match, or a random one without a token. */
export async function seatKey(match: string) {
  if (!token) return undefined;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token + "/" + match));
  const hex = Array.from(new Uint8Array(hash, 0, 18), (n) => n.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 36);
}
