// Match the actual sprite skins until additional player skins are available.
export function tankIdentity(seat: number) {
  return seat % 2 === 1
    ? { variant: "red" as const, color: "#e33b2e" }
    : { variant: "green" as const, color: "#57952d" };
}
