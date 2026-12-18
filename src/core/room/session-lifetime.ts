// React refresh replays effect cleanup/setup while retaining component refs.
// Delay destruction one task so that replay can retain the live connection.
export function sessionLifetime() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    retain() { clearTimeout(timer); timer = undefined; },
    release(close: () => void) {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = undefined; close(); }, 0);
    },
  };
}
