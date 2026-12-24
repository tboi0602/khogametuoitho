import type { Op } from "../../logic/canvas-ops";
import type { RecapChain } from "../../logic/relay/types";

/** One step of a story, shared by the picture and the video. */
export type Slide =
  | { kind: "text"; heading: string; text: string }
  | { kind: "drawing"; heading: string; ops: readonly Op[] };

export const NO_GUESS = "(bỏ lượt đoán)";

export function chainSlides(
  chain: RecapChain,
  nameOf: (playerId: string) => string,
  opsOf: (drawingId: string) => readonly Op[],
): Slide[] {
  return chain.entries.map((entry, index) => {
    const name = nameOf(entry.playerId);
    if (entry.kind === "drawing") return { kind: "drawing", heading: `${name} vẽ`, ops: opsOf(entry.id) };
    return {
      kind: "text",
      heading: index === 0 ? `Từ gốc của ${name}` : `${name} đoán`,
      text: entry.skipped ? NO_GUESS : entry.text,
    };
  });
}

/** Safe on every desktop and phone file system. */
export function fileName(title: string, extension: string): string {
  const base = title.replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60);
  return `ve-doan-tu-${base || "tranh"}.${extension}`;
}
