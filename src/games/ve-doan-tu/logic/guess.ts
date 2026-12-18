export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 2) return Math.abs(m - n);
  const prev = new Uint16Array(n + 1);
  const curr = new Uint16Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev.set(curr);
  }
  return prev[n];
}

export function matchesWord(
  guess: string,
  target: string,
  aliases?: readonly string[],
): boolean {
  const g = fold(guess);
  if (!g) return false;
  if (g === fold(target)) return true;
  if (aliases) {
    for (const alt of aliases) {
      if (g === fold(alt)) return true;
    }
  }
  return false;
}

export function isCloseGuess(
  guess: string,
  target: string,
  aliases?: readonly string[],
): boolean {
  const g = fold(guess);
  if (g.length < 4) return false;
  const candidates = [fold(target), ...(aliases ?? []).map(fold)];
  for (const c of candidates) {
    if (c.length >= 5 && g !== c && levenshtein(g, c) === 1) return true;
  }
  return false;
}
