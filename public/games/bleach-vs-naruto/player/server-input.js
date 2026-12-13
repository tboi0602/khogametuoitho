// AVM2 adapter for the bundled movie. All offsets precede the HUD insertions.
// Reuse the existing LockFrameClientLogic simulation and movement prediction on
// BOTH seats. LANServerCtrl remains responsible for selection and round events.
globalThis.installServerInput = function (bytes, expect, host) {
  function replace(offset, from, to) {
    expect(offset,from);
    bytes.set(to,offset);
  }
  if (host) {
    // LANServerCtrl._connGameLogic type, constructor and receiveUpdate(bytes).
    replace(154417,[185,14],[199,13]);
    replace(390748,[93,185,14,74,185,14],[93,199,13,74,199,13]);
    replace(391088,[79,217,14,1],[79,252,13,1]);
    // Only swap local keyboard sampling. Confirmed input stays in P1,P2 order.
    for (const at of [395703,395934,395711,395942]) {
      replace(at,[102,132,1],[102,129,1]);
    }
    replace(395818,[96,146,1],[96,144,1]);
    // Project the local fighter, keeping collision simulation unchanged.
    for (const at of [396160,396540]) replace(at,[102,160,5],[102,157,5]);
    replace(396640,[102,157,5],[102,160,5]);
  }

  // Before LockFrameClientLogic.render returns, report a checkpoint every
  // 30 consumed frames. This is before presentation-only prediction.
  const end = 396328;
  expect(end,[0xd3,0x20,0xab,0x96,0x48]);
  expect(395846,[0x83,26,5,8,4,5,0xdf,3]);
  const frame = [0x60,0xa7,38];
  const game = [0x60,0x85,1,0x66,21,0x66,0xdc,4];
  const trace = [0x60,54,0x64,0x2c,0xe7,44,...frame,...game,0x66,0xe0,5];
  for (const group of [157,160]) {
    for (const field of [[204,5],[216,5],[177,1],[178,1]]) {
      trace.push(...game,0x66,group,5,0x66,176,5,0x66,...field);
    }
  }
  trace.push(0x41,11,0x29);
  const sample = [...frame,0x24,30,0xa4,0x11,trace.length,0,0,...trace];
  const code = Uint8Array.from([0xd3,0x12,sample.length,0,0,...sample]);
  bytes[395848] = 14;
  const length = 479 + code.length;
  bytes[395852] = 128 | (length & 127);
  bytes[395853] = length >> 7;
  return [end,code];
};
