import type { Player, PlayerId } from "@/core/game/contracts";

/** Clips are kept short so every take, upload and in-browser merge stays quick. */
export const MAX_CLIP_SECONDS = 120;
export const MAX_LINES = 120;
export const MAX_ROLES = 12;
export const MAX_TEXT = 240;

export type DubPhase = "pack" | "record" | "result";

/** One spoken line of the clip, in seconds from the start of the video. */
export type DubLine = {
  id: string;
  start: number;
  end: number;
  /** As heard in the clip. */
  text: string;
  /** Vietnamese subtitle; the same as `text` for a Vietnamese clip. */
  vi: string;
  role: string;
};

export type DubRole = { id: string; name: string };

/**
 * The clip stored for this room. `key` is the file name the Worker gave it. `music` is the MP3
 * background track the host added, if any. The finished dub never plays the clip's own sound:
 * it plays this music, when there is one, under the recorded lines.
 */
export type DubVideo = { key: string; duration: number; width: number; height: number; music?: string };

/** A recorded line. `offset` is where the recording starts, relative to the line's start. */
export type DubTake = { key: string; offset: number; duration: number; by: PlayerId; version: number };

export type DubPack = {
  video: DubVideo | null;
  /** Language the system heard, e.g. "en"; `null` before transcription. */
  language: string | null;
  roles: DubRole[];
  lines: DubLine[];
};

export type DubSettings = { hostId: PlayerId };

export type DubState = DubPack & {
  matchId: string;
  players: readonly Player[];
  hostId: PlayerId;
  seed: number;
  round: number;
  phase: DubPhase;
  /** What the host is doing while preparing the clip, shown to everyone. */
  status: string;
  /** lineId → player who dubs it. */
  assignment: Record<string, PlayerId>;
  /** roleId → players sharing it. */
  roleOwners: Record<string, PlayerId[]>;
  takes: Record<string, DubTake>;
  show: DubShow;
  /** roleId → the player the host gave it to. Roles left out are dealt at random. */
  picks: Record<string, PlayerId>;
  /** Who has allowed the microphone, asked as soon as they join so nobody is stopped mid-game. */
  ready: Record<PlayerId, boolean>;
  /** The host's prepared clips, so guests see the same cards while the host chooses. */
  shelf: DubShelf;
};

/** A prepared clip as its card shows it. `thumb` is a public picture address, or null. */
export type ShelfClip = { id: string; title: string; duration: number; lines: number; roles: string[]; thumb: string | null };
/** `picking` is the clip the host is taking into the room, or "". */
export type DubShelf = { clips: ShelfClip[]; picking: string };
export const MAX_SHELF = 30;

export type DubView = Omit<DubState, "players" | "seed"> & { players: Player[] };

/**
 * The finished dub plays for everyone at once, driven by the host: whether it plays, where the
 * host's clip was when this was sent, whether it is shown large, and a counter that changes on
 * every update so each device knows to follow it.
 */
export type DubShow = { playing: boolean; at: number; big: boolean; seq: number };

export type DubAction =
  | { type: "status"; text: string }
  | { type: "pack"; pack: DubPack }
  | { type: "start" }
  | { type: "take"; lineId: string; key: string; offset: number; duration: number }
  | { type: "drop"; playerId: PlayerId }
  | { type: "finish" }
  | { type: "reopen" }
  | { type: "again" }
  | { type: "newClip" }
  | { type: "show"; playing: boolean; at: number; big: boolean }
  | { type: "shelf"; shelf: DubShelf }
  | { type: "picks"; picks: Record<string, PlayerId> }
  | { type: "ready"; mic: boolean };
