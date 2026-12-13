// Called once per displayed guest tick. Only the confirmed game runs hit
// scripts. Replay unconfirmed movement from its fresh post-tick checkpoint.
export function createMovementRollback(maxOffset = 36) {
  const pending = [];
  const reset = () => { pending.length = 0; };
  function replay(sequence, confirmed, keys, x, y, speed, jump, action, airborne,
                  velocityY, facing, energy, otherX, left, right) {
    // Six-bit serial numbers, ordered transport. Never speculate across
    // ambiguous acknowledgements or carry a prediction through hit stun.
    const distance = (sequence - confirmed) & 63;
    if (!distance || distance >= 32 || (action !== 0 && action !== 14) ||
        !(left <= x && x <= right) || !(speed > 0)) {
      reset();
      return [x, y];
    }
    while (pending.length && ((confirmed - pending[0].seq) & 63) < 32) pending.shift();
    // EXIT_FRAME can repeat while the input clock waits on the network.
    if (pending.at(-1)?.seq !== sequence) pending.push({ seq: sequence, keys });
    // Keep the earliest unconfirmed samples during a stall. Sliding the
    // window would move a stopped player backwards before confirmation.
    if (pending.length > 12) pending.pop();
    const origin = x;
    const floor = y;
    let vy = Math.min(0, velocityY);
    let windup = action === 14 && !airborne && !vy ? 2 : 0;
    let dash = false;
    for (let i = 0; i < pending.length && i < 6; i++) {
      const mask = pending[i].keys;
      // Stop before attacks, assists, defence and transformations.
      if (mask & (256 | 32 | 4 | 2 | 1)) break;
      const direction = Number(!!(mask & 64)) - Number(!!(mask & 128));
      if (!airborne && !windup && !dash && (mask & 16) && jump > 0) windup = 2;
      if (!airborne && !windup && !dash && (mask & 8) && energy >= 20) {
        dash = true;
        facing = direction || facing;
      }
      x += speed * (dash ? facing * 3 : direction);
      if (windup) {
        if (--windup === 0) { vy = -jump; airborne = true; }
      } else if (airborne && vy < 0) {
        y += vy;
        vy = Math.min(0, vy + 0.5);
      }
    }
    // Keep visual corrections small near walls, opponents and platforms.
    const limit = Math.min(maxOffset, Math.max(0, Math.abs(otherX - origin) - 26));
    if ((x - origin) * (otherX - origin) > 0) {
      x = origin + Math.sign(x - origin) * Math.min(limit, Math.abs(x - origin));
    }
    x = Math.max(left, origin - maxOffset, Math.min(right, origin + maxOffset, x));
    return [x, Math.max(floor - maxOffset, y)];
  }
  return { replay, reset };
}
