// The signed-in player's prepared clips (`cloudflare/dub-clips.ts`).
import { api } from "@/core/account/api";
import type { DubPack } from "../../logic/types";

export type ClipSummary = { id: string; title: string; duration: number; lines: number; roles: number; savedAt: number; played: boolean; expiresAt: number; music: boolean };
export type SavedVideo = { duration: number; width: number; height: number };

export const clipVideoUrl = (id: string) => `/api/account/dub/clips/${id}/video`;
export const listClips = () => api<{ clips: ClipSummary[] }>("dub/clips");
export const readClip = (id: string) => api<{ clip: ClipSummary; pack: Omit<DubPack, "video"> & { video: SavedVideo } }>("dub/clips/" + id);
export const saveClip = (title: string, pack: DubPack) => api<{ clip: ClipSummary }>("dub/clips", { method: "POST", json: { title, pack } });
export const updateClip = (id: string, title: string, pack: DubPack) => api<{ clip: ClipSummary }>("dub/clips/" + id, { method: "PUT", json: { title, pack } });
export const deleteClip = (id: string) => api<{ ok: true }>("dub/clips/" + id, { method: "DELETE" });
/** A room copy of the clip; its video then follows the room's 24-hour cleanup. */
export const copyClipToRoom = (id: string) => api<{ pack: DubPack }>(`dub/clips/${id}/use`, { method: "POST" });

export const daysLeft = (expiresAt: number, now = Date.now()) => Math.max(0, Math.ceil((expiresAt - now) / 86_400_000));
