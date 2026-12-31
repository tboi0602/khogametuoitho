// Normalized plot coordinates run from -0.5 to +0.5. The crown settles into the concrete border.
export function turfHeight(u: number, v: number, rolling = true) {
  const crown = Math.max(0, 1 - 4 * u * u) * Math.max(0, 1 - 4 * v * v);
  if (rolling) {
    // Broad uneven hummocks separated by low swales. Their edges meet a level curb.
    const mound = (x: number, z: number, w: number, d: number) => Math.exp(-(((u - x) / w) ** 2 + ((v - z) / d) ** 2));
    return (
      0.113 +
      crown *
        (0.1 +
          1.01 * mound(-0.23, -0.18, 0.155, 0.16) +
          1.09 * mound(0.21, 0.17, 0.17, 0.17) +
          0.95 * mound(-0.19, 0.26, 0.17, 0.13) +
          1.02 * mound(0.23, -0.22, 0.151, 0.135) +
          0.056 * Math.sin(26 * u + 9 * v) * Math.cos(18 * v - 4 * u))
    );
  }
  return (
    0.113 + crown * (0.23 + 0.042 * Math.sin(17 * u + 6 * v) * Math.cos(16 * v) + 0.019 * Math.sin(28 * v - 13 * u))
  );
}
