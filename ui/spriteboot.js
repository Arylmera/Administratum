// The sprite viewer's first script (sprites.html), a plain one so it runs before the module loads: a failed import
// (the page opened as a file, or the server not at the repo root) would otherwise leave "Loading art…" forever.
addEventListener('error', e => {
  const out = document.getElementById('out');
  if (!out) return;
  const hint = globalThis.__TAURI__ ? '' : '\n\nServe the repo root: python -m http.server 8123, then open http://localhost:8123/ui/sprites.html';
  const p = document.createElement('p');
  p.className = 'err';
  p.textContent = `${e.message ?? `Could not load ${e.target?.src}`}${hint}`;
  out.replaceChildren(p);
}, true);
