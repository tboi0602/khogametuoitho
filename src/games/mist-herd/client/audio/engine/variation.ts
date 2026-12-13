export function variation(random = Math.random) {
  const last = new Map<string, number>();
  return (key: string, n: number) => {
    const prev = last.get(key);
    let index = Math.floor(
      random() * (n - (prev !== undefined && n > 1 ? 1 : 0)),
    );
    if (n > 1 && prev !== undefined && index >= prev) index++;
    last.set(key, index);
    return {
      index,
      rate: 0.95 + random() * 0.1,
      gain: 10 ** (((random() - 0.5) * 3) / 20),
      filter: 0.92 + random() * 0.08,
    };
  };
}
