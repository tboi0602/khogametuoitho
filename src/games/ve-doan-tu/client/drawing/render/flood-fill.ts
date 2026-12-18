export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith("#") ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [26, 26, 26];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Pure scanline flood fill on RGBA `Uint8ClampedArray` with tolerance and
 * 1-pixel anti-alias fringe expansion. Fully testable in Vitest Node env.
 */
export function floodFillPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillRgb: readonly [number, number, number],
  tolerance = 48,
): boolean {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

  const startIdx = (sy * width + sx) * 4;
  const tr = data[startIdx];
  const tg = data[startIdx + 1];
  const tb = data[startIdx + 2];
  const [fr, fg, fb] = fillRgb;

  if (Math.abs(tr - fr) <= 2 && Math.abs(tg - fg) <= 2 && Math.abs(tb - fb) <= 2) {
    return false;
  }

  const total = width * height;
  const visited = new Uint8Array(total);
  const matches = (pos: number): boolean => {
    const i = pos * 4;
    return (
      Math.abs(data[i] - tr) <= tolerance &&
      Math.abs(data[i + 1] - tg) <= tolerance &&
      Math.abs(data[i + 2] - tb) <= tolerance
    );
  };

  const stack: number[] = [sx, sy];
  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;
    let rowPos = y * width + x;
    if (visited[rowPos] || !matches(rowPos)) continue;

    while (x > 0 && !visited[rowPos - 1] && matches(rowPos - 1)) {
      x--;
      rowPos--;
    }

    let spanAbove = false;
    let spanBelow = false;
    while (x < width && !visited[rowPos] && matches(rowPos)) {
      visited[rowPos] = 1;
      const i = rowPos * 4;
      data[i] = fr;
      data[i + 1] = fg;
      data[i + 2] = fb;
      data[i + 3] = 255;

      if (y > 0) {
        const up = rowPos - width;
        const upMatch = !visited[up] && matches(up);
        if (!spanAbove && upMatch) {
          stack.push(x, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const dn = rowPos + width;
        const dnMatch = !visited[dn] && matches(dn);
        if (!spanBelow && dnMatch) {
          stack.push(x, y + 1);
          spanBelow = true;
        } else if (spanBelow && !dnMatch) {
          spanBelow = false;
        }
      }

      x++;
      rowPos++;
    }
  }

  // 1px fringe dilation to cleanly cover anti-aliased stroke edges
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = row + x;
      if (visited[p]) continue;
      if (visited[p - 1] || visited[p + 1] || visited[p - width] || visited[p + width]) {
        const i = p * 4;
        // Blend softly only if pixel is closer to target than to an opaque dark outline
        const dr = Math.abs(data[i] - tr);
        const dg = Math.abs(data[i + 1] - tg);
        const db = Math.abs(data[i + 2] - tb);
        if (dr + dg + db < tolerance * 4.5) {
          data[i] = fr;
          data[i + 1] = fg;
          data[i + 2] = fb;
          data[i + 3] = 255;
        }
      }
    }
  }

  return true;
}
