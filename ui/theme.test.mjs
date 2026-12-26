import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BASE, TIER_II, THEMES, WORLDS, T, TEXT, resolve, defineTheme, setTheme, onTheme, themed, hexA, t } from './theme.js';
import './themes.js';
import { MAPS, SCRIBE, ADEPT } from './sprites.js';
import { loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: these tests visit every world

const COLOR = /^(#[0-9a-f]{6}|rgba\(\d+,\d+,\d+,[\d.]+\))$/;
const RGB = /^\d+,\d+,\d+$/;
const tier = resolve(TIER_II);

// Tier II is the art as it was before themes: spot-check values the drawing code used to hard-code.
assert.equal(tier.px.k, '#0e0a08');
assert.equal(tier.ink.brass, '#b8742e');
assert.equal(tier.px.X, '#c8853a');
assert.equal(tier.ink.copperShade, tier.px.Z, 'ink follows the room palette');
assert.equal(tier.ink.screenOff, '#2e6b47');
assert.equal(tier.light.amber, 'rgba(240,168,60,.26)');
assert.equal(hexA(tier.ink.smoke, 0.5), 'rgba(190,180,164,0.5)');
assert.equal(hexA(tier.ink.searchlight, 0.1), 'rgba(255,50,30,0.1)');

// Every map char has a colour in every theme.
const chars = new Set();
const scan = map => map.forEach(row => { for (const c of row) if (c !== '.') chars.add(c); });
Object.values(MAPS).forEach(scan);
for (const dir of ['up', 'down', 'left', 'right']) { SCRIBE[dir].forEach(scan); ADEPT[dir].forEach(scan); }

// A theme over Tier II: px edits flow into the derived ink, explicit ink wins, rank parts merge.
defineTheme({ id: 'test-blue', name: 'Test', px: { g: '#2244aa' }, ink: { wax: '#123456' }, rank: { high: { robe: { r: '#000080' } } }, light: { green: 'rgba(1,2,3,.4)' } });
const blue = resolve(THEMES['test-blue']);
assert.equal(blue.ink.brass, '#2244aa');
assert.equal(blue.ink.wax, '#123456');
assert.equal(blue.ink.coolant, tier.ink.coolant);
assert.equal(blue.rank.high.robe.r, '#000080');
assert.equal(blue.rank.high.robe.z, tier.rank.high.robe.z);
assert.equal(blue.light.green, 'rgba(1,2,3,.4)');
assert.equal(BASE.g, '#b8742e', 'a theme never edits BASE');

// Every registered theme is complete and well-formed.
const flat = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${pre}${k}.`) : [[pre + k, v]]));
for (const id of Object.keys(THEMES)) {
  const t = resolve(THEMES[id]);
  for (const c of chars) assert.match(t.px[c], COLOR, `${id}: px '${c}'`);
  // the base's ink keys, plus the optional ones with no base value (vista.js windowInk: a scene-painting window's glass
  // under the vista), whose slots are the window's own
  const OPTIONAL_INK = { windowVistaDay: 'windowDay', windowVistaNight: 'windowNight' };
  assert.deepEqual(Object.keys(t.ink).filter(k => !(k in OPTIONAL_INK) && k !== 'windowVistaGlass').sort(), Object.keys(tier.ink).sort(), `${id}: ink keys`);
  for (const [k, of] of Object.entries(OPTIONAL_INK)) for (const s of Object.keys(t.ink[k] ?? {})) assert.ok(s in t.ink[of], `${id}: ink.${k}.${s} is a slot of ink.${of}`);
  assert.deepEqual(Object.keys(t.light).sort(), Object.keys(tier.light).sort(), `${id}: light keys`);
  for (const [k, v] of flat({ ...t.ink, windowVistaGlass: undefined })) if (v !== undefined) assert.match(v, COLOR, `${id}: ink.${k}`);
  if (t.ink.windowVistaGlass !== undefined) assert.match(t.ink.windowVistaGlass, /^[^.uv\s]+$/, `${id}: ink.windowVistaGlass, the window's scene chars`);
  for (const [k, v] of Object.entries(t.light)) assert.match(v, k === 'night' || k === 'beam' || k === 'shadow' ? RGB : COLOR, `${id}: light.${k}`);
  assert.ok(t.sash.length >= 1 && t.sash.every(c => COLOR.test(c)), `${id}: sash`);
  for (const r of ['high', 'standard', 'novice']) for (const [k, v] of [...flat(t.rank[r].robe), ...flat(t.rank[r].adept)]) assert.match(v, COLOR, `${id}: rank ${r} ${k}`);
}

// The vista inks: four slots, a two-colour sky, haze, deep and lit, all #rrggbb, in every theme. The spec's
// restraint rule: no red light (day and night), and at night lit windows dimmer than the hall's flame.
const VISTA_KEYS = ['1', '2', '3', '4', 'deep', 'haze', 'lit', 'sky'];
const HEX = /^#[0-9a-f]{6}$/;
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const luma = h => { const [r, g, b] = rgbOf(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
assert.equal(tier.ink.vistaDay.lit, '#c4974f');
assert.deepEqual(tier.ink.vistaNight.sky, ['#030407', '#0b0d13']);
// No theme's flame is outshone since the darker inks (2026-12-19; Night was the exception before). Kept exact, so
// a theme that newly breaks the rule turns this red.
const OUTSHINE = new Set(), outshine = new Set();
for (const id of Object.keys(THEMES)) {
  const t = resolve(THEMES[id]);
  for (const v of ['vistaDay', 'vistaNight']) {
    const ink = t.ink[v];
    // the eight keys, plus the extra slots a sky body may use (5-9, docs/theme-packs.md "The sky"), the same by day and night
    const keys = Object.keys(ink), extra = keys.filter(k => !VISTA_KEYS.includes(k)).sort();
    for (const k of VISTA_KEYS) assert.ok(keys.includes(k), `${id}: ink.${v}.${k}`);
    for (const k of extra) assert.match(k, /^[5-9]$/, `${id}: ink.${v}.${k}: an extra key is a slot 5-9`);
    assert.deepEqual(extra, Object.keys(t.ink.vistaDay).filter(k => !VISTA_KEYS.includes(k)).sort(), `${id}: ink.${v} has the same extra slots as vistaDay`);
    assert.ok(Array.isArray(ink.sky) && ink.sky.length === 2, `${id}: ink.${v}.sky is a pair`);
    for (const [k, c] of flat(ink)) assert.match(c, HEX, `${id}: ink.${v}.${k}`);
    const [r, g] = rgbOf(ink.lit);
    assert.ok(g >= 0.55 * r, `${id}: ink.${v}.lit ${ink.lit} is not red`);
    if (v === 'vistaNight' && luma(ink.lit) >= luma(t.ink.flame)) outshine.add(id);
  }
}
assert.deepEqual([...outshine].sort(), [...OUTSHINE].sort(), 'at night a lit vista window is dimmer than the theme\'s flame (but the known phase 2 themes)');
assert.ok(luma(tier.ink.vistaNight.lit) < luma(tier.ink.flame), 'Ordo Administratum: lit dimmer than its flame');
// The smog a step lighter than the towers (spec D13): the 3D fog goes toward the haze, so a haze darker than the towers'
// lit faces (slot 3) sinks the far towers into black at night. Resolved inks: a style's bands could push it back under.
{
  const ids = Object.keys(THEMES);
  assert.ok(ids.length >= 5, 'the haze rule walks the shipped themes');
  for (const id of ids) for (const v of ['vistaDay', 'vistaNight']) {
    const ink = resolve(THEMES[id]).ink[v];
    assert.ok(luma(ink.haze) > luma(ink[3]), `${id}: ink.${v}.haze ${ink.haze} lighter than slot 3 ${ink[3]}`);
  }
}

// Switching: the T objects stay, their colours change, listeners and themed() follow; unknown ids fall back.
const ink = T.ink, seen = [];
const off = onTheme(t => seen.push(t.id));
const winDay = themed(t => ({ ...t.ink.windowDay }));
const w0 = winDay();
assert.equal(winDay(), w0, 'themed keeps its identity between changes');
setTheme('test-blue');
assert.equal(T.ink, ink);
assert.equal(T.ink.brass, '#2244aa');
assert.equal(T.px.g, '#2244aa');
assert.notEqual(winDay(), w0, 'themed rebuilds after a change');
setTheme('test-blue');
assert.deepEqual(seen, ['test-blue'], 'same theme again: no change');
setTheme('no-such-theme');
assert.equal(T.id, 'tier2');
assert.equal(T.ink.brass, '#b8742e');
assert.deepEqual(seen, ['test-blue', 'tier2']);
off();
delete THEMES['test-blue'];
// A theme lists each art family once.
for (const [id, th] of Object.entries(THEMES)) if (th.art) assert.equal(new Set(th.art).size, th.art.length, `${id}: an art family listed twice`);
// The shipped themes are there (and so checked by the completeness loop above).
assert.deepEqual(Object.keys(THEMES).sort(), ['contrast', 'corpo', 'cyber', 'darwin', 'forge', 'matrix', 'night', 'orbital', 'rain', 'synth', 'tier2', 'tower', 'vault', 'xenos']);
// Neon Grid's accents: its art, its colours rehued, but skin, the alarm and the sashes kept.
for (const id of ['corpo', 'rain', 'matrix', 'synth']) {
  const a = resolve(THEMES[id]), n = resolve(THEMES.cyber);
  assert.equal(THEMES[id].artOf, 'cyber');
  assert.notEqual(a.px.t, n.px.t, `${id}: neon rehued`);
  assert.deepEqual([a.px[':'], a.px.a, a.sash], [n.px[':'], n.px.a, n.sash], `${id}: skin, alarm, sashes kept`);
}
for (const th of Object.values(THEMES)) assert.ok(th.world in WORLDS, `${th.id}: world ${th.world} is not in WORLDS`);

// A light chrome (dark words on pale bars, light words on --blood and --wax), no shipped theme's since Breaking Bad
// became a theme pack: its ui as that world had it, checked beside every theme below, so a pack can still draw one.
const LIGHT_CHROME = {
  '--bg': '#e9edf0', '--bar': '#dfe4e7', '--ink': '#26282b', '--dim': '#525b60', '--light': '#26282b',
  '--edge': '#c7d0d4', '--btn': '#f4f6f7', '--copper': '#3f6e3b', '--outline': '#26282b', '--bone': '#f4f6f7',
  '--iron': '#9aa3a8', '--green': '#3f6e3b', '--red': '#d0452f', '--pink': '#a63a24', '--blood': '#8a2a1e',
  '--glow': '#f2c230', '--wax': '#3f6e3b', '--wax-deep': '#2a4a27', '--alarm': '#e03a2a', '--flame': '#0b2540',
  '--label': '#ffffff', '--label-sel': '#cfe9ff', '--label-btn': '#f4f6f7', '--plaque': '#dfe4e7',
  '--on-blood': '#ffffff', '--ink-on-blood': '#ffffff', '--pink-on-blood': '#ffd2c8', '--green-on-blood': '#c8f0c4',
  '--flame-on-wax': '#ffffff', '--honours-ink': '#ffffff', '--yes': '#5f9e5a', '--yes-deep': '#3f6e3b',
  '--card': '#ffffff', '--paper': '#ffffff', '--paper-edge': '#c7d0d4', '--paper-hi': '#ffffff',
  '--paper-tab': '#f4f6f7', '--paper-q': '#f8fafb', '--paper-shade': '#dfe4e7', '--paper-line': '#c7d0d4',
  '--paper-ink': '#26282b', '--paper-ink-2': '#3a3d42', '--paper-ink-3': '#525b60', '--paper-err': '#d0452f',
  '--leather': '#c7d0d4', '--leather-deep': '#9aa6ac', '--chart-new': '#5f9e5a', '--chart-cache': '#3a6ea5',
  '--rod-hi': '#ffffff', '--rod': '#9aa3a8', '--rod-lo': '#6b767c', '--rod-edge': '#26282b', '--rod-cap': '#ffffff',
  '--display': "'VT323', monospace", '--paper-accent': '#3f6e3b',
};
const CHROMES = [...Object.keys(THEMES).map(id => [id, resolve(THEMES[id]).ui]), ['light chrome', LIGHT_CHROME]];
// Chrome colours: a theme's ui keys are CSS variables index.html declares.
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const base = fs.readFileSync(new URL('./css/base.css', import.meta.url), 'utf8'); // the :root defaults
const styles = ['base', 'hall', 'panels'].map(f => fs.readFileSync(new URL(`./css/${f}.css`, import.meta.url), 'utf8')).join('\n');
const cssVars = new Set([...base.slice(base.indexOf(':root {'), base.indexOf('}', base.indexOf(':root {'))).matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]));
assert.ok(cssVars.size > 40, 'found the :root variables');
for (const [id, chrome] of CHROMES) for (const [k, v] of Object.entries(chrome)) {
  assert.ok(cssVars.has(k), `${id}: ui ${k} is not a :root variable`);
  // --display is the title font: a bundled family (index.html @font-face) with a generic fallback
  if (k === '--display') assert.match(v, /^'(VT323|Pirata One)', (serif|monospace)$/, `${id}: ui ${k}`);
  else assert.match(v, COLOR, `${id}: ui ${k}`);
}

// Wording: a theme only changes keys TEXT has; every key the page and the code ask for exists.
const keysOf = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keysOf(v, `${pre}${k}.`) : [pre + k]));
const all = new Set(keysOf(TEXT));
for (const id of Object.keys(THEMES)) {
  for (const k of keysOf(THEMES[id].text ?? {})) assert.ok(all.has(k), `${id}: text key ${k} is not in TEXT`);
  for (const k of keysOf(resolve(THEMES[id]).text)) {
    const v = k.split('.').reduce((o, p) => o[p], resolve(THEMES[id]).text);
    assert.ok(typeof v === 'string' || (Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string')), `${id}: text ${k}`);
  }
}
const asked = new Set([...html.matchAll(/data-t(?:-title|-aria)?="([^"]+)"/g)].map(m => m[1]));
for (const f of ['app.js', 'chrome.js', 'card.js', 'chronicon.js', 'overlay.js', 'settings.js', 'settingspanel.js']) for (const m of fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8').matchAll(/\b(?:t|say)\('([a-zA-Z.-]+)'/g)) asked.add(m[1]);
assert.ok(asked.size > 25, 'found the texts asked for');
for (const k of asked) assert.ok(all.has(k), `text key '${k}' is asked for but not in TEXT`);
for (const k of ['busy', 'shell', 'idle', 'waiting']) assert.ok(all.has(`status.${k}`), `status.${k}`); // card.js: status.${s.status}
for (const k of ['high', 'standard', 'novice']) assert.ok(all.has(`rank.${k}`), `rank.${k}`);
// t(): placeholders, plurals, nested keys, a theme's wording, unknown keys
assert.equal(t('petitions', { n: 1 }), '1 petition');
assert.equal(t('petitions', { n: 0 }), '0 petitions');
assert.equal(t('adeptOf', { kind: 'Explore', owner: 'api' }), 'Explore · adept of api');
assert.equal(t('toast.stale', { name: 'api' }), 'Petition still waiting: api');
assert.equal(t('no.such.key'), 'no.such.key');
setTheme('xenos');
assert.equal(t('motto'), 'Suffer not the alien to live');
assert.equal(t('rank.high'), 'Magos', 'a theme keeps the wording it does not change');
// Darwin's apes wear a lab collar whose tag (t T z) is the same at every rank: ranks recolour the fur alone, never the
// tag (the base ranks gild t T z, a robe's trim)
setTheme('darwin');
assert.deepEqual(['high', 'novice'].map(r => ['t', 'T', 'z'].map(k => ({ ...T.px, ...T.rank[r].robe })[k])), [['t', 'T', 'z'].map(k => T.px[k]), ['t', 'T', 'z'].map(k => T.px[k])], 'darwin: one collar tag at every rank');
setTheme('tier2');

// Chrome contrast (WCAG ratio), every theme: each foreground the page draws over a fill (index.html), text >= 4.5,
// icons and borders >= 3. A theme's ui over base.css's :root, var() resolved.
{
  const css = base.slice(base.indexOf(':root {'), base.indexOf('}', base.indexOf(':root {')));
  const ROOT = Object.fromEntries([...css.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
  const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(u => (u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const PAIRS = [ // [foreground, fill, minimum, where]
    ['--light', '--bar', 4.5, '.count.ask, #quiet'], ['--light', '--edge', 3, '#vigil armed'], ['--light', '--label', 4.5, '.edge'],
    ['--light', '--leather', 4.5, 'card and settings buttons'], ['--on-blood', '--blood', 4.5, 'Chronicon tab'], ['--ink-on-blood', '--blood', 4.5, '.lbl.stale'],
    ['--flame', '--bar', 4.5, '.count.link'], ['--flame-on-wax', '--wax', 4.5, '.count.alarm'], ['--flame-on-wax', '--wax-deep', 4.5, 'the alarm blink'], ['--pink-on-blood', '--blood', 4.5, '.lbl.stale .sub'],
    ['--green-on-blood', '--blood', 4.5, '.lbl .ans button:hover'], ['--ink', '--label-sel', 4.5, '.lbl.sel (stale or risky too)'], ['--pink', '--label-sel', 4.5, '.lbl.sel .sub'],
    ['--copper', '--bar', 3, 'header .icon'], ['--paper-ink-3', '--paper-tab', 4.5, 'Chronicon tabs'], ['--wax', '--card', 4.5, '#card .err'], ['--paper-accent', '--card', 4.5, '#card .files .more'], ['--flame', '--label', 4.5, '.edge.alarm, .lbl.stuck border'],
    ['--pink', '--bar', 4.5, '.count.on'], ['--pink', '--bg', 4.5, 'pink on the page'], ['--pink', '--label', 4.5, '.lbl .sub'],
    ['--dim', '--bar', 4.5, '.motto, .count'], ['--ink', '--label', 4.5, '.lbl'], ['--green', '--label-btn', 4.5, '.lbl .ans button'],
    // F13: the phone page's --dim over its page (mobile.css .dim, .task; its .count is on --bar, above)
    ['--dim', '--bg', 4.5, 'mobile .dim, .task'],
    // F13: --paper-ink-2 (the card's meta lines, Settings hints and units) over every parchment fill it is drawn on
    ['--paper-ink-2', '--paper', 4.5, 'Settings hints'], ['--paper-ink-2', '--card', 4.5, '#card .turn, .meta, .watch'], ['--paper-ink-2', '--paper-hi', 4.5, 'Settings labels'],
    ['--paper-ink-2', '--paper-q', 4.5, '.lbl.question .sub'],
    // F10: the focus ring (>= 3, a non-text mark) over every surface it is drawn on. The ring is an outline, so it lies outside
    // the element it rings, on what is behind it: --focus on the chrome (the header, the page, the scene behind a label: --label),
    // --focus-paper (a parchment surface's --focus) on parchment
    ['--focus', '--bar', 3, 'focus ring: header'], ['--focus', '--label', 3, 'focus ring: label'], ['--focus', '--bg', 3, 'focus ring: page'],
    ['--focus-paper', '--card', 3, 'focus ring: card'], ['--focus-paper', '--paper', 3, 'focus ring: panels'], ['--focus-paper', '--paper-tab', 3, 'focus ring: Chronicon tabs'],
    ['--focus-paper', '--paper-hi', 3, 'focus ring: Settings fields'], ['--focus-paper', '--paper-q', 3, 'focus ring: question label'], ['--focus-paper', '--paper-edge', 3, 'focus ring: the sheet edge'],
    // F13: the Chronicon's chart colours over its sheet (>= 3, graphical marks): the bars, and the icon glyphs that stand alone (the
    // pass tick, the fail cross); the gold, orange, light and ink of PAL sit inside a darker outline or beside a darker colour
    ['--chart-new', '--paper', 3, 'Chronicon bars'], ['--chart-cache', '--paper', 3, 'Chronicon bars'],
    ['--chart-red', '--paper', 3, 'Chronicon icons: tests fail'], ['--chart-green', '--paper', 3, 'Chronicon icons: tests pass'],
  ];
  // Known shortfalls in themes this check found already shipped: each must still fail, so fixing one forces its removal here.
  const KNOWN = new Set(['night --dim/--bar', 'cyber --dim/--bar', 'synth --dim/--bar',
    'orbital --flame-on-wax/--wax', 'matrix --flame-on-wax/--wax', 'tower --flame-on-wax/--wax', 'vault --flame-on-wax/--wax', 'orbital --pink-on-blood/--blood',
    'darwin --green-on-blood/--blood', 'orbital --copper/--bar',
    'cyber --paper-ink-3/--paper-tab', 'orbital --paper-ink-3/--paper-tab', 'synth --paper-ink-3/--paper-tab', 'tower --paper-ink-3/--paper-tab', 'vault --paper-ink-3/--paper-tab', 'darwin --paper-ink-3/--paper-tab',
    'xenos --wax/--card', 'night --wax/--card', 'cyber --wax/--card', 'orbital --wax/--card', 'corpo --wax/--card', 'rain --wax/--card', 'synth --wax/--card', 'tower --wax/--card', 'vault --wax/--card',
    'corpo --paper-accent/--card',
    'night --paper-ink-2/--paper', 'night --paper-ink-2/--card', 'night --dim/--bg', 'cyber --dim/--bg', 'synth --dim/--bg']);
  // the on-blood colours apply only while the label's fill is --blood: never to a selected label (on --label-sel)
  for (const m of styles.matchAll(/([^{}]*)\{[^}]*color: var\(--(?:ink|pink)-on-blood\)/g)) {
    if (/\.lbl\.(stale|risky)/.test(m[1])) assert.ok(m[1].includes(':where(:not(.sel))'), `css: '${m[1].trim()}' colours a selected label for --blood`);
  }
  // The check as a function, so a fixture can prove it goes red: the problems of `chromes` ([id, ui] pairs) over PAIRS, and the
  // KNOWN pairs it met. A pair below its minimum is a problem unless KNOWN; a KNOWN pair that passes is one too.
  const verdict = (chromes, known = new Set()) => {
    const problems = [], seen = new Set();
    for (const [id, chrome] of chromes) {
      const ui = { ...ROOT, ...chrome };
      const val = k => { let v = ui[k]; for (let i = 0; i < 4 && v?.startsWith('var('); i++) v = ui[v.slice(4, -1).trim()]; return v; };
      for (const [f, b, min, where] of PAIRS) {
        const r = ratio(val(f), val(b)), key = `${id} ${f}/${b}`;
        if (known.has(key)) { seen.add(key); if (r >= min) problems.push(`${key} now passes (${r.toFixed(2)}): drop it from KNOWN`); }
        else if (r < min) problems.push(`${id}: ${f} on ${b} (${where}) contrast ${r.toFixed(2)} < ${min}`);
      }
    }
    return { problems, seen };
  };
  const real = verdict(CHROMES, KNOWN);
  assert.deepEqual(real.problems, [], 'chrome contrast');
  assert.deepEqual([...real.seen].sort(), [...KNOWN].sort(), 'every KNOWN shortfall names a real theme and pair');
  // A deliberately low fixture turns the check red: a focus ring the colour of the bar, bars the colour of the sheet, hints
  // and the phone's dim words the colour of their fill; and a theme pack that lists none of the new keys is fine (the defaults).
  const fixture = verdict([['low-fixture', { '--focus': ROOT['--bar'], '--chart-new': ROOT['--paper'], '--paper-ink-2': ROOT['--paper'], '--dim': ROOT['--bg'] }]]);
  for (const need of ['--focus on --bar', '--chart-new on --paper', '--paper-ink-2 on --paper', '--dim on --bg']) assert.ok(fixture.problems.some(p => p.includes(need)), `the low fixture is caught: ${need}`);
  assert.deepEqual(verdict([['pack without the new keys', {}]]).problems, [], 'the defaults hold on their own');
  // the Hall of Honours' words (--honours-ink) over the fill of each of the plaque's title and mark fields (its most
  // common colour inside the border; a world's texture specks aside)
  const { TITLE, ROW } = await import('../tools/honours_art/kit.mjs');
  const low = [];
  for (const id of Object.keys(THEMES)) {
    setTheme(id);
    const ink = { ...ROOT, ...resolve(THEMES[id]).ui }, val = k => { let v = ink[k]; for (let i = 0; i < 4 && v?.startsWith('var('); i++) v = ink[v.slice(4, -1).trim()]; return v; };
    for (const [f, [x0, y0, w, h]] of [TITLE, ...[0, 1, 2, 3].map(ROW)].entries()) {
      const n = {};
      for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) { const c = T.px[MAPS.HONOURS[y][x]] ?? 'clear'; n[c] = (n[c] ?? 0) + 1; }
      const fill = Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], r = fill === 'clear' ? 0 : ratio(val('--honours-ink'), fill);
      if (r < 4.5) low.push(`${id} ${f ? `row${f - 1}` : 'title'}`);
    }
  }
  setTheme('tier2');
  // shipped before this check: the Neon Grid title band is the bright accent under light words (asserted still so)
  assert.deepEqual(low, ['cyber title', 'corpo title', 'rain title', 'matrix title', 'synth title'], 'Hall of Honours words over their fields');
}
// 40k ranks (spec 2026-11-21-rank-art): one high look and one novice look in every Ordo, standard the Ordo's own robe;
// the ladder dark to light: the novice's robe darker than every Ordo's, the high's lighter;
// the three ranks apart at a glance (RGB distance of the robe, and of the adept's bone), and high's gilt never a sash colour
{
  const ORDOS = ['tier2', 'forge', 'xenos', 'night', 'contrast'], KEYS = ['r', 'R', 'd', 't', 'T', 'z', 'j', 'g', 'G'], AKEYS = ['q', 'Q', 'b', 'J', 'I']; // not x: the high's mantle is the Ordo's trim colour
  const robe = (t, r) => ({ ...t.px, ...t.rank[r].robe }), adept = (t, r) => ({ ...t.px, ...t.rank[r].adept });
  const dist = (a, b) => Math.hypot(...[1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
  const all = ORDOS.map(id => resolve(THEMES[id]));
  const lum = h => [1, 3, 5].reduce((a, i, k) => a + [0.299, 0.587, 0.114][k] * parseInt(h.slice(i, i + 2), 16), 0);
  for (const r of ['high', 'novice']) {
    for (const k of KEYS) assert.equal(new Set(all.map(t => robe(t, r)[k])).size, 1, `one ${r} in every Ordo: robe ${k}`);
    for (const k of AKEYS) assert.equal(new Set(all.map(t => adept(t, r)[k])).size, 1, `one ${r} in every Ordo: adept ${k}`);
  }
  for (const t of all) {
    for (const [a, b] of [['high', 'standard'], ['high', 'novice'], ['standard', 'novice']]) {
      // the novice's black robe beside an Ordo's dark one: its machine body tells them apart (rankart.test.mjs), not the cloth
      if (b !== 'novice' || a !== 'standard') assert.ok(dist(robe(t, a).r, robe(t, b).r) >= 80, `${t.id}: ranks apart, robe ${a}/${b} (${robe(t, a).r} ${robe(t, b).r})`);
      assert.ok(dist(adept(t, a).q, adept(t, b).q) >= 80, `${t.id}: ranks apart, adept ${a}/${b} (${adept(t, a).q} ${adept(t, b).q})`);
    }
    for (const k of ['t', 'T', 'z', 'j', 'g', 'G']) assert.ok(!t.sash.includes(robe(t, 'high')[k]), `${t.id}: high's gilt ${k} is no sash colour`);
    assert.ok(lum(robe(t, 'novice').r) < lum(robe(t, 'standard').r) && lum(robe(t, 'standard').r) < lum(robe(t, 'high').r), `${t.id}: dark to light, novice < standard < high`);
  }
}
// The 40k ladder stays in the 40k worlds: every other shipped theme resolves its ranks as it did before it
// (ui/fixtures/rank-before-40k-ladder.json: the resolved ranks of main at a64250a), and a theme from outside with no
// rank of its own gets that older base too, never the ivory / black ladder
{
  const before = JSON.parse(fs.readFileSync(new URL('./fixtures/rank-before-40k-ladder.json', import.meta.url), 'utf8'));
  for (const [id, rank] of Object.entries(before)) assert.deepEqual(resolve(THEMES[id]).rank, rank, `${id}: ranks as before the 40k ladder`);
  assert.deepEqual(Object.keys(before).sort(), Object.keys(THEMES).filter(id => THEMES[id].world !== 'w40k').sort(), 'the snapshot covers every non-40k theme');
  const outside = resolve({ id: 'pack-x', world: 'cyber', name: 'X' });
  assert.deepEqual(outside.rank, before.tower ? resolve({ id: 'pack-y', world: 'arcane', name: 'Y' }).rank : outside.rank);
  assert.notEqual(outside.rank.high.adept.q, TIER_II.rank.high.adept.q, 'a theme from outside: not the 40k ivory');
  assert.equal(resolve(THEMES.xenos).rank.high.adept.q, TIER_II.rank.high.adept.q, 'a 40k Ordo: the ladder');
}
// The panels' wording (L3b): the keys exist in Tier II, and a world that renames petitions renames the phone's empty line too.
{
  for (const k of ['prefs.theme', 'prefs.look', 'prefs.resetArmed', 'log.empty', 'mobile.empty', 'petition.armed']) assert.ok(t(k) !== k, `${k} is a wording key`);
  assert.equal(t('petition.armed'), 'Approve? click again');
  for (const id of ['cyber', 'darwin', 'orbital', 'tower', 'vault']) {
    const own = resolve(THEMES[id]).text;
    assert.notEqual(own.mobile.empty, TEXT.mobile.empty, `${id}: the phone's empty line follows its word for a petition`);
    assert.notEqual(own.log.empty, TEXT.log.empty, `${id}: its own book`);
  }
}
// L4a: the CI verdict's wording (lane L4b codes against these names and {placeholders}), its Chronicon kinds, Settings > Status.
{
  const PLACEHOLDERS = { running: ['branch', 'sha', 'done', 'total'], pass: ['branch', 'sha'], fail: ['branch', 'sha', 'check'], timeout: ['branch', 'sha'], error: ['branch', 'sha'], open: [] };
  for (const id of Object.keys(THEMES)) {
    const text = resolve(THEMES[id]).text;
    for (const [k, names] of Object.entries(PLACEHOLDERS)) {
      assert.deepEqual([...new Set([...text.ci[k].matchAll(/\{(\w+)\}/g)].map(m => m[1]))].sort(), [...names].sort(), `${id}: ci.${k} keeps its placeholders`);
    }
    for (const k of ['ci-pass', 'ci-fail']) assert.equal(typeof text.event[k], 'string', `${id}: event.${k}`);
    assert.equal(typeof text.prefs.cat.status, 'string', `${id}: the Status category`);
  }
  assert.equal(t('ci.running', { branch: 'main', sha: 'abc1234', done: 2, total: 5 }), 'CI · main · abc1234 · running 2/5');
  assert.equal(t('ci.fail', { branch: 'main', sha: 'abc1234', check: 'build' }), 'CI · main · abc1234 · failed: build');
  assert.equal(t('ci.timeout', { branch: 'main', sha: 'abc1234' }), 'CI · main · abc1234 · no verdict after 30 min');
  for (const id of ['cyber', 'darwin', 'orbital', 'tower', 'vault']) {
    const own = resolve(THEMES[id]).text;
    assert.notEqual(own.event['ci-pass'], TEXT.event['ci-pass'], `${id}: rewords the CI events like its neighbours`);
    assert.notEqual(own.prefs.cat.status, TEXT.prefs.cat.status, `${id}: its own Status tab`);
  }
}
// vista3d (spec D17) rides from the theme to T: "none" for a world with no city, unset elsewhere (the reader's default)
defineTheme({ id: 'test-void', name: 'Void', vista3d: 'none' });
assert.equal(resolve(THEMES['test-void']).vista3d, 'none');
setTheme('test-void');
assert.equal(T.vista3d, 'none', 'T carries the vista3d of the theme');
setTheme('tier2');
assert.equal(T.vista3d, undefined, 'and drops it on a theme without one');
// an optional ink with no base value (ink.windowVistaDay) leaves with the theme that set it: the next theme never
// inherits another world's glass
THEMES['test-glass'] = { ...THEMES.forge, id: 'test-glass', art: [], ink: { ...THEMES.forge.ink, windowVistaDay: { u: '#101010' } } };
setTheme('test-glass'); assert.equal(T.ink.windowVistaDay?.u, '#101010', 'the theme sets its glass');
setTheme('tier2'); assert.equal(T.ink.windowVistaDay, undefined, 'and the next theme drops it');
delete THEMES['test-glass'];
console.log('theme ok');
