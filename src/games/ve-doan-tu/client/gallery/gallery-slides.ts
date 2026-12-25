import { CANVAS_HEIGHT } from "../../logic/canvas-ops";
import type { Slide } from "../export/slides";
import type { DrawingRecord } from "./records";

/** Rebuild the reveal from the pictures the player still has in the selected group. */
export function gallerySlides(drawings: readonly DrawingRecord[]): Slide[] {
  const slides: Slide[] = [];
  for (const record of drawings) {
    const { word, drawer, parts, guess } = record;
    const prior = slides.at(-1);
    if (!prior || prior.kind !== "text" || prior.text !== word) {
      slides.push({ kind: "text", heading: record.groupLabel, text: word });
    }
    if (parts) {
      const partHeight = record.partHeight ?? CANVAS_HEIGHT;
      parts.forEach((_, i) => slides.push({
        kind: "drawing", heading: `Phần ${i + 1}/${parts.length}`, parts: parts.slice(0, i + 1),
        partHeight, lastOnly: true,
      }));
      slides.push({ kind: "drawing", heading: drawer, parts, partHeight });
    } else {
      slides.push({ kind: "drawing", heading: `${drawer} vẽ`, parts: [record.ops] });
      if (guess) slides.push({ kind: "text", heading: "Lời đoán", text: guess });
    }
  }
  return slides;
}
