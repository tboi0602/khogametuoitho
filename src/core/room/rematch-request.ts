/** Coalesce repeated clicks while the room validates/launches a new match. */
export function createRematchRequest() {
  let pending: Promise<boolean> | undefined;
  return {
    run(start: () => Promise<boolean>) {
      if (!pending) {
        pending = Promise.resolve().then(start).finally(() => { pending = undefined; });
      }
      return pending;
    },
  };
}
