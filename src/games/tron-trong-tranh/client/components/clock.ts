export function clock(seconds: number) {
  const t = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(t / 3600);
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    (hours ? hours + ":" : "") +
    two(Math.floor(t / 60) % 60) +
    ":" +
    two(t % 60)
  );
}
