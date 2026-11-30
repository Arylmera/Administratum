// The sprite viewer's page script (sprites.html): every sprite of every theme, the shipped ones and, in the app, the
// added ones (themes.js loads the packs through the backend). Its own window in the app, so the hall's theme is
// untouched while this one switches T through every world.
import { THEMES, T, setTheme } from './theme.js';
import './themes.js';
import { loadAllArt } from './sprites.js';
import { catalog } from './spritecatalog.js';
import { contactShadow } from './depth.js';
import { outline, outlined } from './outline.js';
import { tauri } from './bridge.js';
import { el } from './dom.js';

// In the app the guard refuses every new window (webguard.rs), so the GitHub links are left out there.
const LINKS = !tauri();
const REPO = 'https://github.com/Arylmera/Administratum';
// Art family -> its discussion issue (the "Sprite board", #3). A family without one opens a new Sprite issue.
const ISSUE = { scribe: 4, adept: 5, magos: 6, workstations: 7, cogitator: 8, sanctum: 9, gate: 10, refectorium: 11, walls: 12,
  clutter: 13, skull: 14, petitions: 15, fire: 16, 'room-floor': 17, 'room-walls': 18, 'room-pipes': 19, 'room-doors': 20 };
const newIssue = id => `${REPO}/issues/new?template=sprite.yml&title=${encodeURIComponent(`[sprite] ${id}`)}&sprite=${encodeURIComponent(id)}`;

const $ = id => document.getElementById(id);
const link = (href, text) => Object.assign(el('a', null, text), { href, target: '_blank', rel: 'noopener' });
const caption = (ref, text) => { const c = el('figcaption'); c.append(el('span', 'ref', ref), text); return c; };
const pref = (k, d) => { try { return localStorage.getItem(`sprites.${k}`) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`sprites.${k}`, v); } catch {} };

await loadAllArt(); // sprites.js loads the active theme's art only; the viewer shows every world
// Every theme's catalogue, each cell resolved to colours now (T.px is refilled on the next setTheme).
const ids = Object.keys(THEMES), names = Object.fromEntries(ids.map(id => [id, THEMES[id].name]));
const byTheme = {};
for (const id of ids) {
  setTheme(id);
  byTheme[id] = new Map(catalog().map(e => [e.id, { ...e, cells: e.cells.map(({ rows, over }) => {
    const pal = { ...T.px, ...over };
    return rows.map(r => [...r].map(c => (c === '.' ? null : pal[c] ?? null)));
  }) }]));
}
// Rows: column A's list, then what another world draws that A does not (an optional frame, a scribe's gesture), in that
// world's order, so the other columns show "not in this world" there (sprite_sheet.mjs --list numbers them the same).
const order = [...byTheme[ids[0]].values()];
for (const id of ids.slice(1)) for (const e of byTheme[id].values()) if (!order.some(o => o.id === e.id)) order.push(e);
const col = id => String.fromCharCode(65 + ids.indexOf(id)); // A, B, ... in THEMES order, whatever is shown

// Colour grid -> ImageData; cells laid side by side 2 px apart (as the PNG gallery), or one per frame when animated.
function image(cells) {
  const fw = cells.map(c => Math.max(...c.map(r => r.length))), h = Math.max(...cells.map(c => c.length));
  const w = fw.reduce((a, b) => a + b, 0) + 2 * (cells.length - 1), img = new ImageData(w, h);
  let x0 = 0;
  cells.forEach((c, i) => {
    c.forEach((row, y) => row.forEach((col, x) => {
      if (!col) return;
      const o = (y * w + x0 + x) * 4;
      img.data.set([parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16), 255], o);
    }));
    x0 += fw[i] + 2;
  });
  return img;
}
// The sprite as a canvas; with "depth", 4 px taller, over a contact shadow per cell (as ui/depth.js shadowOf, in art
// px: 1 logical = 2 art px), so each prop and figure shows the shadow it gets in the hall.
const PAD = 4;
function canvasOf(cells) {
  const img = image(cells), shade = $('depth').checked, cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height + (shade ? PAD : 0);
  const g = cv.getContext('2d');
  if (!shade) { g.putImageData(img, 0, 0); return cv; }
  let x0 = 0;
  for (const c of cells) {
    let lo = Infinity, hi = -1;
    for (const row of c.slice(-3)) row.forEach((col, x) => { if (col) { lo = Math.min(lo, x); hi = Math.max(hi, x); } });
    if (hi >= 0) { const rx = (hi - lo + 1) / 2 + 3; contactShadow(g, { cx: x0 + (lo + hi + 1) / 2, cy: c.length, rx, ry: rx / 3 }, 0.6); }
    x0 += Math.max(...c.map(r => r.length)) + 2;
  }
  const tmp = document.createElement('canvas');
  tmp.width = img.width; tmp.height = img.height;
  tmp.getContext('2d').putImageData(img, 0, 0);
  g.drawImage(tmp, 0, 0);
  return cv;
}
const same = (a, b) => JSON.stringify(a.cells) === JSON.stringify(b.cells);

const animated = []; // [canvas, frames]
let shown = new Set(pref('themes', ids.join(',')).split(',').filter(id => THEMES[id]));
if (!shown.size) shown = new Set(ids);

function render() {
  const q = $('q').value.trim().toLowerCase(), z = +$('zoom').value;
  document.documentElement.style.setProperty('--z', `${z}px`);
  $('zv').textContent = `${z}×`;
  animated.length = 0;
  const stripOn = $('strip').checked;
  outline.on = stripOn;
  document.body.classList.toggle('strip-mode', stripOn);
  let cellN = 0;
  const out = document.createDocumentFragment(), sections = new Map();
  order.forEach((base, i) => {
    const n = i + 1; // row number over the whole list, so a filter never renumbers
    if (q && !`${n} ${base.id} ${base.family} ${base.note}`.toLowerCase().includes(q)) return;
    let sec = sections.get(base.family);
    if (!sec) {
      sec = document.createElement('section');
      const n = ISSUE[base.family];
      const h2 = el('h2', null, base.family);
      if (LINKS) h2.append(link(n ? `${REPO}/issues/${n}` : `${REPO}/issues?q=label%3Asprite`, n ? `discuss #${n} ↗` : 'sprite issues ↗'));
      sec.append(h2);
      sections.set(base.family, sec); out.append(sec);
    }
    const row = document.createElement('div');
    row.className = 'row';
    // Built as elements, never as HTML: a row may come from an added theme's art, and a caption names that theme.
    const meta = el('div', 'meta'), about = el('p', null, `${base.size} logical px · `), strip = el('div', 'themes');
    String(base.note).split('`').forEach((s, k) => about.append(k % 2 ? el('code', null, s) : s));
    meta.append(el('span', 'ref', String(n)), el('code', null, base.id), about);
    if (LINKS) meta.append(link(newIssue(base.id), 'new issue ↗'));
    row.append(meta, strip);
    for (const id of ids) {
      if (!shown.has(id)) continue;
      const e = byTheme[id].get(base.id);
      if (!e) { // the hall never draws it in this world (spritecatalog.js): an empty cell keeps the column and its ref
        const fig = el('figure', 'absent');
        fig.id = `${col(id)}${n}`;
        fig.append(el('div', 'stage', 'not in this world'), caption(fig.id, names[id]));
        strip.append(fig);
        continue;
      }
      let frames = e.anim ? e.cells.map(c => canvasOf([c])) : [canvasOf(e.cells)];
      if (stripOn) { setTheme(id); frames = frames.map(outlined); }
      const fig = document.createElement('figure'), cv = document.createElement('canvas');
      cv.width = frames[0].width; cv.height = frames[0].height;
      cv.style.width = `${cv.width * z}px`;
      cv.getContext('2d').drawImage(frames[0], 0, 0);
      if (frames.length > 1) animated.push([cv, frames]);
      const theirs = e.src.includes('/');
      fig.id = `${col(id)}${n}`;
      fig.append(el('div', 'stage'), caption(fig.id, `${names[id]}${theirs ? ' · own art' : ''}`));
      fig.firstChild.classList.add(cellN++ % 2 ? 'cell-dark' : 'cell-light');
      fig.firstChild.append(cv, document.createElement('i'));
      if ($('diff').checked && id !== ids[0] && !theirs && same(e, base)) fig.classList.add('same');
      strip.append(fig);
    }
    sec.append(row);
  });
  $('out').replaceChildren(out);
  if (!sections.size) $('out').textContent = 'No sprite matches.';
  document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center' });
}

// Walk cycles at the hall's pace.
let tick = 0;
setInterval(() => {
  tick++;
  for (const [cv, f] of animated) { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(f[tick % f.length], 0, 0); }
}, 180);

// Controls, remembered per browser.
for (const id of ids) {
  const b = document.createElement('button');
  b.className = 'chip'; b.textContent = `${col(id)} · ${names[id]}`; b.setAttribute('aria-pressed', shown.has(id));
  b.onclick = () => { shown.has(id) ? shown.delete(id) : shown.add(id); b.setAttribute('aria-pressed', shown.has(id)); save('themes', [...shown].join(',')); render(); };
  $('themes').append(b);
}
const setBg = () => { document.body.className = `bg-${$('bg').value}${$('grid').checked ? ' grid' : ''}`; };
for (const [k, d] of [['zoom', '4'], ['bg', 'dark']]) $(k).value = pref(k, d);
for (const k of ['grid', 'diff', 'depth', 'strip']) $(k).checked = pref(k, '') === '1';
$('zoom').oninput = () => { save('zoom', $('zoom').value); render(); };
$('bg').onchange = () => { save('bg', $('bg').value); setBg(); };
$('grid').onchange = () => { save('grid', $('grid').checked ? '1' : ''); setBg(); };
$('diff').onchange = () => { save('diff', $('diff').checked ? '1' : ''); render(); };
$('depth').onchange = () => { save('depth', $('depth').checked ? '1' : ''); render(); };
$('strip').onchange = () => { save('strip', $('strip').checked ? '1' : ''); render(); };
$('q').oninput = render;
$('reload').onclick = () => location.reload();
addEventListener('hashchange', () => document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center' }));
addEventListener('keydown', ev => { if (ev.key === 'r' && ev.target === document.body) location.reload(); });
setBg(); render();
