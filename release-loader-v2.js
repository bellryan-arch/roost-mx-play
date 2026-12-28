// GitHub's text-only publishing path stores compressed binaries in versioned chunks.
// They are reassembled locally; no third-party script or executable is downloaded.
(() => {
  const originalFetch = window.fetch.bind(window);
  const manifestPromise = originalFetch('./release0523/manifest2.json').then(r => {
    if (!r.ok) throw new Error('Release manifest unavailable. Reload to retry.');
    return r.json();
  });
  async function asset(name) {
    const info = (await manifestPromise)[name];
    if (!info) throw new Error('Asset missing: ' + name);
    const chunks = [];
    let fetched = 0;
    for (let i = 0; i < info.chunks.length; i += 4) {
      const group = await Promise.all(info.chunks.slice(i, i + 4).map(async path => {
        const r = await originalFetch('./' + path);
        if (!r.ok) throw new Error('Release download incomplete. Reload to retry.');
        const raw = atob(await r.text());
        return Uint8Array.from(raw, c => c.charCodeAt(0));
      }));
      chunks.push(...group);
      fetched += group.length;
      const text = document.getElementById('download-label');
      if (text) text.textContent = 'Loading ' + (name.endsWith('.wasm') ? 'engine' : 'game') + ' · ' + fetched + '/' + info.chunks.length;
    }
    const blob = new Blob(chunks);
    const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream, { headers: { 'Content-Type': info.type, 'Content-Length': String(info.size) } });
  }
  window.fetch = (input, options) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    const name = url.pathname.split('/').pop();
    if (url.origin === location.origin && ['index.wasm', 'index.pck'].includes(name)) return asset(name);
    return originalFetch(input, options);
  };
})();
