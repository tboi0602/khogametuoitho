const codes = ["KeyA", "KeyD", "KeyW", "KeyX", "KeyZ", "ArrowLeft", "ArrowRight", "ArrowUp", "KeyL", "KeyK"];
export function bindInput(local: boolean, send: (i: number, mask: number) => void, unlock: () => void) {
  const held = new Map<string, [number, number]>();
  function update(source: string, i: number, bit: number, down: boolean) {
    if (down) {
      unlock();
      held.set(source, [i, bit]);
    } else held.delete(source);
    let mask = 0;
    for (const [side, key] of held.values()) if (side === i) mask |= key;
    send(i, mask);
  }
  function key(e: KeyboardEvent) {
    const code = codes.includes(e.code) ? e.code : e.key.length === 1 ? "Key" + e.key.toUpperCase() : e.key;
    const k = codes.indexOf(code);
    if (k < 0 || (e.type === "keydown" && (e.metaKey || e.altKey || e.ctrlKey))) return;
    e.preventDefault();
    if (!e.repeat) update(code, local && k >= 5 ? 1 : 0, 1 << k % 5, e.type === "keydown");
  }
  function clear() {
    held.clear();
    send(0, 0);
    if (local) send(1, 0);
  }
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  window.addEventListener("blur", clear);
  return {
    update,
    dispose() {
      clear();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
    },
  };
}
