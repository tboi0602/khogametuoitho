import { useEffect } from "react";

// Light from the room to the end of the match; these 3D games only up to the match.
const LIGHT_GAMES = ["ve-doan-tu", "long-tieng", "caro", "tien-len", "tank-maze"];
const LIGHT_ROOMS = ["fart-together", "mist-herd", "tron-trong-tranh", "lat-dat"];

/**
 * Marks the document so screens that were not restyled keep their old colours and lettering:
 * the match itself of the 3D games, and every /play/ screen of any other game.
 */
export function useClassicSkin(gameId: string, inMatch: boolean) {
  const classic = !LIGHT_GAMES.includes(gameId) && (inMatch || !LIGHT_ROOMS.includes(gameId));
  useEffect(() => {
    if (!classic) return;
    document.documentElement.dataset.theme = "classic";
    return () => { delete document.documentElement.dataset.theme; };
  }, [classic]);
}
