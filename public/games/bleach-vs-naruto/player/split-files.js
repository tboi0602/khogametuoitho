// Keep every static asset below the hosting limit while presenting complete SWFs to Ruffle.
window.loadGameFiles = async function loadGameFiles() {
  const base = new URL('.', location.href);
  const response = await fetch(new URL('parts.json', base));
  if (!response.ok) throw new Error('Missing asset manifest');
  const parts = new Map(Object.entries(await response.json()).map(([name, sizes]) => [new URL(name, base).href, sizes]));
  const fetchFile = window.fetch.bind(window);
  window.fetch = async function(input, init) {
    const request = new Request(input, init);
    const info = parts.get(request.url);
    if (!info || request.method !== 'GET') return fetchFile(input, init);
    const [count, size] = info;
    const buffers = await Promise.all(Array.from({length:count}, async (_, i) => {
      const part = await fetchFile(request.url + '.part' + i, {signal:request.signal});
      if (!part.ok) throw new Error('Missing asset part ' + i);
      return part.blob();
    }));
    const blob = new Blob(buffers, {type:'application/x-shockwave-flash'});
    if (blob.size !== size) throw new Error('Incomplete game file');
    const result = new Response(blob, {headers:{'Content-Type':blob.type,'Content-Length':String(size)}});
    Object.defineProperty(result, 'url', {value:request.url});
    return result;
  };
};
