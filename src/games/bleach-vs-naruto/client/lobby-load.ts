const base = "/games/bleach-vs-naruto/player/";
type Manifest = { launch: string[]; files: Record<string,[string,number]> };

declare global {
  interface Window { narutoWarm?: Map<string,Promise<void>> }
}

// Limited to the four launch chunks. Do not guess which WASM variant
// or characters the player will need. The iframe reuses pending requests.
export async function prepareLobby(signal: AbortSignal) {
  const network = (navigator as Navigator & {connection?:{saveData?:boolean}}).connection;
  if (network?.saveData || !window.caches || !crypto.subtle || signal.aborted) return;
  const cache = await caches.open("naruto-v1");
  const response = await fetch(base+"startup.json",{cache:"no-cache",signal});
  if (!response.ok) return;
  const { launch, files }: Manifest = await response.json();
  const pending = window.narutoWarm ??= new Map();
  await Promise.all(launch.slice(0,4).map(async name=>{
    if (!/^packs\/start-\d+\.part$/.test(name)) return;
    const [hash,length] = files[name];
    if (!/^[0-9a-f]{64}$/.test(hash) || length>8*1024*1024 || signal.aborted) return;
    if (pending.has(hash)) return pending.get(hash);
    const key = base+"cached/"+hash;
    async function warm() {
      if (await cache.match(key)) return;
      const part = await fetch(base+name,{signal,priority:"low"});
      if (!part.ok) return;
      const bytes = await part.arrayBuffer();
      if (bytes.byteLength!==length || signal.aborted) return;
      const digest = await crypto.subtle.digest("SHA-256",bytes);
      const actual = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
      if (actual===hash && !signal.aborted) await cache.put(key,new Response(bytes));
    }
    const task = warm().catch(()=>{}).finally(()=>pending.delete(hash));
    pending.set(hash,task);
    return task;
  }));
}
