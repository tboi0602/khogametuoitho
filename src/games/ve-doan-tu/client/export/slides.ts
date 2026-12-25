import { STITCH_HEIGHT, type Op } from "../../logic/canvas-ops";
import type { RecapChain } from "../../logic/relay/types";
import type { GameMode } from "../../logic/types";

/** One step of a story, shared by the picture and the video. */
export type Slide =
  | { kind: "text"; heading: string; text: string }
  /** Several parts are stitched together, unless only the last one is asked for. */
  | { kind: "drawing"; heading: string; parts: readonly (readonly Op[])[]; partHeight?: number; lastOnly?: boolean };

export const NO_GUESS = "(bỏ lượt đoán)";
export const slideMs = (slide: Slide) => slide.kind === "drawing" ? 3000 : 2000;

export function chainSlides(
  chain: RecapChain,
  nameOf: (playerId: string) => string,
  opsOf: (drawingId: string) => readonly Op[],
): Slide[] {
  return chain.entries.map((entry, index) => {
    const name = nameOf(entry.playerId);
    if (entry.kind === "drawing") return { kind: "drawing", heading: `${name} vẽ`, parts: [opsOf(entry.id)] };
    return {
      kind: "text",
      heading: index === 0 ? `Từ gốc của ${name}` : `${name} đoán`,
      text: entry.skipped ? NO_GUESS : entry.text,
    };
  });
}

/** The word and the finished picture; a video also shows each part being added. */
export function stitchSlides(
  chain: RecapChain,
  nameOf: (playerId: string) => string,
  opsOf: (drawingId: string) => readonly Op[],
  partByPart: boolean,
): Slide[] {
  const word = chain.entries.find((entry) => entry.kind === "text");
  const drawn = chain.entries.flatMap((entry) => entry.kind === "drawing" ? [entry] : []);
  const parts = drawn.map((entry) => opsOf(entry.id));
  const slides: Slide[] = [{ kind: "text", heading: `Từ khoá của ${nameOf(chain.ownerId)}`, text: word?.text ?? "" }];
  if (partByPart) {
    drawn.forEach((entry, i) => slides.push({
      kind: "drawing", heading: `${nameOf(entry.playerId)} vẽ phần ${i + 1}`, parts: parts.slice(0, i + 1), partHeight: STITCH_HEIGHT, lastOnly: true,
    }));
  }
  if (parts.length) slides.push({ kind: "drawing", heading: artistNames(drawn.map((entry) => nameOf(entry.playerId))), parts, partHeight: STITCH_HEIGHT });
  return slides;
}

export const artistNames = (names: readonly string[]) => [...new Set(names)].join(", ");

export const slidesFor = (mode: GameMode, chain: RecapChain, nameOf: (id: string) => string, opsOf: (id: string) => readonly Op[], video: boolean) =>
  mode === "stitch" ? stitchSlides(chain, nameOf, opsOf, video) : chainSlides(chain, nameOf, opsOf);

/** Safe on every desktop and phone file system. */
export function fileName(title: string, extension: string): string {
  const base = title.replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60);
  return `ve-doan-tu-${base || "tranh"}.${extension}`;
}
