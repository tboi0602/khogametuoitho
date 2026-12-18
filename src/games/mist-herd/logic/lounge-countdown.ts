export function loungeCountdown() {
  let deadline: number | null = null;
  return {
    begin(now: number) {
      if (deadline === null) deadline = now + 5000;
    },
    cancel() {
      deadline = null;
    },
    active() {
      return deadline !== null;
    },
    remaining(now: number) {
      return deadline === null
        ? 0
        : Math.max(1, Math.ceil((deadline - now) / 1000));
    },
    finished(now: number) {
      return deadline !== null && now >= deadline;
    },
  };
}
