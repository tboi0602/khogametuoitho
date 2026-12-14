const caps = { step: 8, action: 6, ambient: 6, creature: 6, ui: 4 };
export type Group = keyof typeof caps;
export type Voice = {
  group: Group;
  priority: number;
  stop: () => void;
  update?: () => void;
};
export function voices() {
  const active = new Set<Voice>();
  function add(v: Voice) {
    const same = Array.from(active).filter((a) => a.group === v.group);
    const pool =
      same.length >= caps[v.group]
        ? same
        : active.size >= 28
          ? Array.from(active)
          : [];
    if (pool.length) {
      const victim = pool.reduce((a, b) => (a.priority <= b.priority ? a : b));
      if (victim.priority > v.priority) return false;
      active.delete(victim);
      victim.stop();
    }
    active.add(v);
    return true;
  }
  return {
    add,
    active,
    remove: (v: Voice) => active.delete(v),
    clear() {
      for (const v of active) v.stop();
      active.clear();
    },
  };
}
