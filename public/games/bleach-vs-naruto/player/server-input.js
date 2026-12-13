// AVM2 adapter for the bundled movie. All offsets precede the HUD insertions.
// Reuse the existing LockFrameClientLogic simulation on
// BOTH seats. LANServerCtrl remains responsible for selection and round events.
globalThis.installServerInput = function (bytes, expect, host) {
  function replace(offset, from, to) {
    expect(offset,from);
    bytes.set(to,offset);
  }
  const inserts = [];
  if (host) {
    // The host LAN callback dispatches every binary packet to receiveUpdate.
    // Offer it to receiveSyncUpdate first. The engine checks opcode and size.
    expect(395384,[58,0xd0,0x30]);
    const sync = Uint8Array.from([0xd0,0xd1,0x4f,0xfb,13,1]);
    bytes[395384] += sync.length;
    inserts.push([395387,sync]);
    // LANServerCtrl._connGameLogic type, constructor and receiveUpdate(bytes).
    replace(154417,[185,14],[199,13]);
    replace(390748,[93,185,14,74,185,14],[93,199,13,74,199,13]);
    replace(391088,[79,217,14,1],[79,252,13,1]);
    // Only swap local keyboard sampling. Confirmed input stays in P1,P2 order.
    for (const at of [395703,395934,395711,395942]) {
      replace(at,[102,132,1],[102,129,1]);
    }
    replace(395818,[96,146,1],[96,144,1]);
  }

  // Both players must render the same confirmed fighter coordinates as the
  // camera and player markers. Skip only the block that attaches ENTER_FRAME
  // restoreView and EXIT_FRAME predictView to the local fighter's MovieClip.
  // Input sampling, pair application and catch-up all precede this block.
  const attachView = 396152;
  const returnPair = 396328;
  expect(attachView - 4,[0x4f,0xb9,38,1,0x60,0x85,1,0x66,21,0x66,0xdc,4,0x66,160,5]);
  expect(returnPair,[0xd3,0x20,0xab,0x96,0x48]);
  bytes.set([0x10,returnPair - attachView - 4,0,0],attachView);

  // Sample at the input boundary BEFORE advancing or applying a correction.
  // Even a stalled client reports its state while waiting for this exact tick.
  const at = 395951;
  expect(at,[0x60,0xa8,38,0x60,0xa7,38]);
  expect(395846,[0x83,26,5,8,4,5,0xdf,3]);
  const frame = [0x60,0xa7,38];
  const game = [0x60,0x85,1,0x66,21,0x66,0xdc,4];
  const trace = [0x60,54,0x64,0x2c,0xe7,44,...frame,...game,0x66,0xab,12,...game,0x66,0xe0,5];
  for (const group of [157,160]) {
    for (const field of [[204,5],[216,5],[177,1],[178,1]]) {
      trace.push(...game,0x66,group,5,0x66,176,5,0x66,...field);
    }
  }
  trace.push(0x41,12,0x29);
  const sample = [...frame,0x24,10,0xa4,0x11,trace.length,0,0,...trace];
  const code = Uint8Array.from([...frame,0x12,sample.length,0,0,...sample]);
  bytes[395848] = 16;
  const length = 479 + code.length;
  bytes[395852] = 128 | (length & 127);
  bytes[395853] = length >> 7;
  inserts.push([at,code]);
  return inserts;
};
