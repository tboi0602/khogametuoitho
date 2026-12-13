// Both modes report cooldowns. Only LAN restricts the selection controls.
// Patch the in-memory movie before Ruffle starts, never the cached assets.
globalThis.prepareFightMovie = async function prepareFightMovie(movie, role) {
  const online = role === "host" || role === "guest";
  const header = new Uint8Array(await movie.slice(0,8).arrayBuffer());
  if (String.fromCharCode(...header.slice(0,3)) !== "CWS") throw Error("Unknown launch format");
  const stream = movie.slice(8).stream().pipeThrough(new DecompressionStream("deflate"));
  const body = await new Response(stream).blob();
  const prefix = new Uint8Array(await body.slice(0, 400000).arrayBuffer());
  const view = new DataView(prefix.buffer);
  const expect = (at, bytes) => {
    if (!bytes.every((value,i)=>prefix[at+i]===value)) throw Error("Unsupported selector at "+at);
  };
  // Offsets in the uncompressed body of the shipped launch movie. Check
  // method signatures and branches so a new engine fails closed.
  expect(709,[0xbf,0x14]);
  expect(719,[109,101,114,103,101,100,0]);
  const guest = role === "guest";
  function disable(at, slot) {
    expect(at,[0x60,slot,0x0a,0x2a,0x12]);
    // getlex selector -> pushfalse, nop, nop. All branch offsets stay intact.
    prefix.set([0x27,0x02,0x02],at);
  }
  if (online) {
    for (const [start, one, two] of [[215734,2,62],[215866,2,61],[217559,66,329]]) {
      expect(start,[0xd0,0x30]);
      disable(start+(guest?one:two),guest?0xb5:0xb7);
    }
  }
  if (guest) {
    disable(217559+592,0xbb);
    for (const at of [219187,219206,219225]) {
      expect(at,[0xd0,0x30,0x60,0xbb,0x0a]);
      prefix[at+2]=0x47; // mapPrev, mapNext, mapConfirm return immediately
    }
  }
  // Observe the real selector coordinates, including wraparound, mouse and touch.
  // Insert trace("SELECT", selector == _p1Slt, item.ui.x, item.ui.y, _selectState)
  // after pushscope in SelectFighterStage.moveToSelectFighter.
  const at = 216980;
  expect(at-7,[0xec,4,3,3,0,1,85,0xd0,0x30,0xd1,0x20,0x61,0xf8,0x0a]);
  const trace = Uint8Array.from(online ? [
    0x60,54,0x64,0x2c,0xe8,11,0xd1,0x60,0xb5,10,0xab,
    0xd2,0x66,0xe5,10,0x66,0xb1,1,0xd2,0x66,0xe5,10,0x66,0xb2,1,
    0x60,0xae,10,0x41,5,0x29
  ] : []);
  if (online) {
    prefix[at-5]=7;
    prefix[at-1]+=trace.length;
  }
  // Insert after pushscope, before the first branch. Existing branch offsets
  // stay relative to their original instructions. These bodies use 2-byte U30 lengths.
  function instrument(start, signature, stack, code) {
    expect(start-8, signature);
    expect(start,[0xd0,0x30]);
    const length = (prefix[start-2]&127) + 128*prefix[start-1] + code.length;
    prefix[start-6]=stack;
    prefix[start-2]=128|(length&127);
    prefix[start-1]=length>>7;
    return [start+2, Uint8Array.from(code)];
  }
  // FighterMcCtrler.render: trace("fzqi", fighter.team.id, fighter.fzqi,
  // GameConfig.FPS_GAME, JSON.stringify(action._cdObj)). Read only, no input hooks.
  const report = [
    0x60,54,0x64,0x2c,0x92,26,
    0x60,0xf1,34,0x66,0xd6,5,0x66,0xa4,5,
    0x60,0xf1,34,0x66,0xd3,20,
    0x60,0x9a,1,0x66,0x99,2,
    0x60,105,0x60,0xf2,34,0x66,0xfc,35,0x46,106,1,
    0x41,5,0x29
  ];
  // FighterAttacker.renderAnimate exposes the exact timeline frame of the
  // move that disables an action. Skip effects without an attached team.
  const clipAt=282492;
  expect(clipAt-7,[0x90,13,3,1,0,1,56,0xd0,0x30,0x60,0xd6,24]);
  const clipTrace=[
    0x60,54,0x64,0x2c,0xb3,42,
    0x60,0xc9,24,0x66,0xd6,5,0x66,0xa4,5,
    0x60,0x8b,4,0x64,0x60,0x86,9,0x41,1,
    0x60,0x86,9,0x66,0xbb,22,
    0x60,0x86,9,0x66,0x95,19,
    0x41,5,0x29
  ];
  const effect=Uint8Array.from([
    0x60,0xc9,24,0x12,clipTrace.length+10,0,0,
    0x60,0xc9,24,0x66,0xd6,5,0x12,clipTrace.length,0,0,
    ...clipTrace
  ]);
  prefix[clipAt-5]=7;
  prefix[clipAt-1]+=effect.length;
  const changes = [
    // GameCtrl.destory clears stale timers when leaving a fight.
    instrument(190164,[0xb8,1,2,1,0,1,0xd4,1],3,[0x60,54,0x64,0x2c,0xe3,7,0x41,1,0x29]),
    [at+2,trace],
    [clipAt+2,effect],
    instrument(366241,[0xb9,23,3,1,0,1,0xd6,1],8,[
      0x60,0xf1,34,0x12,report.length+10,0,0,
      0x60,0xf1,34,0x66,0xd6,5,0x12,report.length,0,0,
      ...report
    ])
  ];
  if (online && globalThis.serverMatch) changes.push(...globalThis.installServerInput(prefix,expect,!guest));
  const extra = changes.reduce((sum,[,code])=>sum+code.length,0);
  view.setUint32(711,view.getUint32(711,true)+extra,true);
  header[0]=70;
  new DataView(header.buffer).setUint32(4,8+body.size+extra,true);
  const chunks=[header];
  let last=0;
  for(const [offset,code] of changes) {
    chunks.push(prefix.subarray(last,offset),code);
    last=offset;
  }
  return new Blob([...chunks,prefix.subarray(last),body.slice(prefix.length)],{type:movie.type});
};

globalThis.selectionMarkers = function selectionMarkers(host) {
  const layer = document.createElement("div");
  layer.className="pick-layer";
  document.body.append(layer);
  const markers = ["1P","2P"].map(label=>{
    const item=document.createElement("b");
    item.textContent=label;
    item.hidden=true;
    layer.append(item);
    return item;
  });
  const notice = document.createElement("span");
  notice.hidden=true;
  layer.append(notice);
  const own = host ? 0 : 1;
  let stage=-1;
  let remote;
  function move(slot,x,y) {
    const item=markers[slot];
    item.style.left=(x/8)+"%";
    item.style.top=(y/6)+"%";
    item.hidden=false;
  }
  function clear() {
    stage=-1;
    markers.forEach(item=>{
      item.hidden=true;
      item.removeAttribute("data-locked");
    });
    notice.hidden=true;
  }
  function observe(line) {
    if (line==="选择地图") {
      clear();
      notice.textContent=host ? "1P · Chọn bản đồ" : "Đang chờ 1P chọn bản đồ";
      notice.hidden=false;
    }
    if (!line.startsWith("SELECT ")) return;
    const [,isOne,left,top,step]=line.split(" ");
    const slot=isOne==="true"?0:1;
    const x=Math.round(Number(left)),y=Math.round(Number(top));
    if (!Number.isFinite(x+y)) return;
    if (Number(step)!==stage) {
      clear();
      stage=Number(step);
    }
    if (slot!==own && remote?.[1]===stage) move(slot,remote[2],remote[3]);
    else move(slot,x,y);
    if (slot===own) parent.postMessage(["CURSOR",stage,x,y],location.origin);
  }
  function packet(data,local=false) {
    if(data[0]==="CURSOR"){
      remote=data;
      if(stage===data[1]) move(1-own,data[2],data[3]);
      return true;
    }
    if(data[0]==="SELECT") {
      if(data[1]===1) markers[local?own:1-own].setAttribute("data-locked","");
      else {clear();remote=undefined;}
    }
    return false;
  }
  return {observe,packet};
};
