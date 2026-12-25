/** Three-way merge of saved game data: this browser, the account, and what both last agreed on. */
export type Values = Record<string, string>;
export type SyncPlan = {
  writeLocal: Values;
  removeLocal: string[];
  set: Values;
  remove: string[];
  base: Values;
};

/** Short fingerprint, so the agreed copy does not double what the browser stores. */
export function fingerprint(value: string) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x5bd1e995);
  }
  return `${value.length}:${(a >>> 0).toString(36)}:${(b >>> 0).toString(36)}`;
}

export function planSync(local: Values, remote: Values, base: Values): SyncPlan {
  const plan: SyncPlan = { writeLocal: {}, removeLocal: [], set: {}, remove: [], base: {} };
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base)])) {
    const here: string | undefined = local[key];
    const there: string | undefined = remote[key];
    const agreed: string | undefined = base[key];
    const mark = (value: string | undefined) => (value === undefined ? undefined : fingerprint(value));
    let result = here;
    if (here !== there) {
      // Only one side moved: follow it. Both moved: this browser is in use, so it wins.
      // First meeting (nothing agreed yet): the account wins.
      const takeThere =
        mark(here) === agreed ||
        (mark(there) !== agreed && there !== undefined && (agreed === undefined || here === undefined));
      result = takeThere ? there : here;
      if (takeThere) {
        if (there === undefined) plan.removeLocal.push(key);
        else plan.writeLocal[key] = there;
      } else if (here === undefined) plan.remove.push(key);
      else plan.set[key] = here;
    }
    if (result !== undefined) plan.base[key] = fingerprint(result);
  }
  return plan;
}
