import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { createCanvas, drawSlide } from "./draw-slide";
import { saveFile } from "./save-file";
import { fileName, slideMs, type Slide } from "./slides";

/** One GIF frame per slide. Don't retain uncompressed frames for a whole room. */
export async function saveAlbumGif(
  slides: readonly Slide[], title: string, signal: AbortSignal, onProgress: (ratio: number) => void,
) {
  if (!slides.length) throw new Error("Empty slideshow");
  const [canvas, ctx] = createCanvas(640, 545);
  const { width, height } = canvas;
  const gif = GIFEncoder();
  try {
    for (const [index, slide] of slides.entries()) {
      signal.throwIfAborted();
      drawSlide(ctx, slide, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: slideMs(slide), repeat: 0 });
      onProgress((index + 1) / slides.length);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    signal.throwIfAborted();
    gif.finish();
    saveFile(new Blob([gif.bytes()], { type: "image/gif" }), fileName(title, "gif"));
  } finally {
    canvas.width = canvas.height = 0;
  }
}
