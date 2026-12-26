/** Rules shared by the Worker and the browser, so both reject the same input. */
export type Profile = {
  username: string; name: string; nickname: string; avatar: number;
  /** Set by the server for the ADMINNAME account. The server checks it again on every admin call. */
  admin?: boolean;
};

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const NAME_MAX = 24;
export const MAX_AVATAR_BYTES = 300_000;
/** A SQLite row in a Durable Object holds at most 2 MB. */
export const MAX_DRAWING_BYTES = 1_500_000;
export const MAX_VALUE_CHARS = 100_000;
export const MAX_DATA_KEYS = 200;
export const STORAGE_QUOTA_BYTES = 50_000_000;

/** Saved game data that follows the account. Graphics quality stays per device. */
const SYNC_KEYS = new Set([
  "lat-dat:look",
  "kgt:lat-dat:audio",
  "kgt:ve-doan-tu:used:v1",
  "kgt:tank-maze:keys:v1",
  "bvn-audio-v1",
  "mist-herd.audio",
  "kgt:tien-len:muted",
  "kgt:mist-herd:lobby-muted",
]);
const SYNC_PREFIXES = ["kgt-room-rules:", "lat-dat:progress:1:"];

export const isSyncKey = (key: string) =>
  key.length <= 160 && (SYNC_KEYS.has(key) || SYNC_PREFIXES.some((prefix) => key.startsWith(prefix)));

export const isDrawingId = (id: string) => /^[\w:.-]{1,120}$/.test(id);

export const normalizeUsername = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase().normalize("NFC") : "";

export const validUsername = (username: string) => /^[a-z0-9_]{3,20}$/.test(username);

export const validPassword = (value: unknown): value is string =>
  typeof value === "string" && value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;

/** Same cleaning as the name field in the game lobby. */
export const cleanProfileText = (value: unknown) =>
  typeof value === "string" ? value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX) : "";

/** The name other players see. */
export const displayName = (profile: Pick<Profile, "name" | "nickname" | "username">) =>
  profile.nickname || profile.name || profile.username;
