// The themes beyond Ordo Administratum (theme.js), loaded from their data files: ui/art/themes.json lists them in
// order, each in its own folder ui/art/<id>/ with its theme.json (themepack.js: the format, the check) beside its art.
// A theme is parsed, never evaluated. Picked in Settings (adm.theme); the gallery renders any of them
// (node tools/sprite_sheet.mjs --theme <id>). Then the packs (loadPacks): themes from outside, never trusted.
import { defineTheme, setTheme, T, THEMES, WORLDS } from './theme.js';
import { checkTheme, LOCKED, scoped, themeOf } from './themepack.js';
import { ART, readArt } from './art.js';
import { invoke, REMOTE } from './bridge.js';
import { addHD, dropHD, readLook } from './hd/worlds.js';

// The folder of a theme's own files (theme.json, its art): where loadThemes read it from; else ui/art/<id>/, or
// ui/art/ itself for Ordo Administratum. A pack's theme: its pack's reader over its folder (art.js takes either).
const roots = new Map();
const shipped = id => (id === 'tier2' ? ART : new URL(`${id}/`, ART).href);
export const artRootOf = id => roots.get(id) ?? shipped(id);

// The ids a style may name as its base: Ordo Administratum and every world theme registered so far.
const bases = new Set(['tier2']);
const isId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(id); // it names a folder
// Registers the themes of `ids` in order, each from theme.json in the folder rootOf(id); a style's base must come
// before it. The files are read all at once, then checked and registered one by one. Throws
// Error('theme <id>: <problem>') at the first problem, before registering that theme.
export async function loadThemes(ids, rootOf) {
  const at = ids.map(id => (isId(id) ? rootOf(id) : null));
  const reads = at.map(root => root && readArt('theme.json', 'json', root).then(json => ({ json }), e => ({ e })));
  for (const [i, id] of ids.entries()) {
    const fail = (problem, cause) => { throw new Error(`theme ${id}: ${problem}`, { cause }); };
    if (!isId(id)) fail('an id is lower-case letters, digits and -');
    if (THEMES[id]) fail('already registered');
    const { json, e } = await reads[i];
    if (e) fail(`cannot read ${id}/theme.json (${e.message})`, e);
    const bad = checkTheme(json, { bases, worlds: new Set(Object.keys(WORLDS)) });
    if (bad.length) fail(bad.join('; '));
    defineTheme(themeOf(id, json, json.base && THEMES[json.base]));
    roots.set(id, at[i]);
    if (!json.base) bases.add(id);
    if (json.worldName && !WORLDS[json.world]) WORLDS[json.world] = json.worldName;
  }
}

await loadThemes(await readArt('themes.json', 'json'), shipped);

// ---- packs ---------------------------------------------------------------------------------------------------------
// A pack: a folder of themes from outside (owner/repo, or local/<folder>), listed and read by the backend. Its themes
// are `<pack>:<folder>`, its worlds `<pack>:<world>` unless a shipped world's (themepack.js scoped). Those ids are
// registry keys only: a pack's files are read through its reader, by `<folder>/<file>`, never by a path built from an
// id. A pack's failure is recorded in PACKS and leaves that theme out; it never throws, never touches a shipped theme.
// What loads but is left out (a frame this version does not know: warnTheme) is a warning, the theme kept.
// PACKS: pack id -> { dir, themes: [{ id, name, world, style }], problems: [{ theme: folder | null, message }],
// warnings: [{ theme: folder, message }] }.
export const PACKS = new Map();
const packed = new Map(); // a pack's theme id -> { pack, folder }
export const packOf = id => packed.get(id);
const SHIPPED_BASES = new Set(bases), SHIPPED_WORLDS = new Set(Object.keys(WORLDS));
const isFolder = f => typeof f === 'string' && /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(f); // a plain name, no leading .
const say = e => { try { return String(e?.message ?? e); } catch { return 'unreadable error'; } };

// Registers the packs' themes after the shipped ones, each pack's world themes first, then its styles, in its order.
// `packs`: [{ id, dir, themes: [folder] }], as the backend lists them. The reader's contract: `read(dir, path)` resolves
// to the bytes (Uint8Array) of `path` = `<folder>/<file>` in the pack, and a missing file rejects with code 'ENOENT'
// (absence: a world without faces, a 39° family not drawn yet); `dir` is the backend's own name for the pack's folder,
// passed back to the reader verbatim and never used to build a path or URL here. Call it before sprites.js and
// faces.js load: they read the packs' art at start, and the other themes' when they are switched to. Never throws.
export async function loadPacks(packs, read) {
  for (const pack of Array.isArray(packs) ? packs : []) {
    try { await loadPack(pack, read); } catch (e) { console.error(`theme pack: ${say(e)}`); }
  }
}
async function loadPack({ id, dir, themes }, read) {
  if (typeof id !== 'string' || !id || id.includes(':') || PACKS.has(id) || typeof dir !== 'string') throw new Error(`refused: ${JSON.stringify(id)}`);
  const entry = { dir, themes: [], problems: [], warnings: [] }, problem = (theme, message) => entry.problems.push({ theme, message });
  PACKS.set(id, entry);
  if (!Array.isArray(themes)) return problem(null, 'themes: must be a list of folders');
  const folders = [];
  for (const f of themes) {
    if (!isFolder(f)) problem(String(f), 'not a plain folder name');
    else if (folders.includes(f)) problem(f, 'listed twice');
    else folders.push(f);
  }
  const root = f => name => read(dir, `${f}/${name}`);
  const files = await Promise.all(folders.map(f => readArt('theme.json', 'json', root(f)).then(json => ({ f, json }), e => ({ f, e }))));
  const ok = files.filter(({ f, json, e }) => {
    if (e) problem(f, `cannot read ${f}/theme.json (${say(e)})`);
    else if (!json || typeof json !== 'object' || Array.isArray(json)) problem(f, `${f}/theme.json: theme: not an object`);
    else return true;
    return false;
  });
  const looks = new Map(REMOTE ? [] : ok.map(({ f }) => [f, readLook(root(f)).then(look => ({ look }), e => ({ e }))])); // the phone has no HD view
  const own = new Set(SHIPPED_BASES), worlds = new Set(Object.keys(WORLDS));
  for (const { f, json } of [...ok.filter(x => !x.json.base), ...ok.filter(x => x.json.base)]) {
    const sid = `${id}:${f}`;
    let set = false, named = null; // what this theme registered, undone if anything after it throws
    try {
      const s = scoped(id, f, json, { own: folders, shipped: [...SHIPPED_WORLDS] });
      if (THEMES[s.id]) { problem(f, 'already registered'); continue; }
      const bad = checkTheme(s.json, { bases: own, worlds, locked: LOCKED }); // a pack cannot reword safety texts
      if (bad.length) { problem(f, `${f}/theme.json: ${bad.join('; ')}`); continue; }
      set = true;
      const t = defineTheme(themeOf(s.id, s.json, s.json.base && THEMES[s.json.base]));
      packed.set(s.id, { pack: id, folder: f });
      roots.set(s.id, root(f));
      if (!s.json.base) own.add(s.id);
      if (s.json.worldName && !WORLDS[s.json.world]) { WORLDS[named = s.json.world] = s.json.worldName; worlds.add(named); }
      entry.themes.push({ id: s.id, name: t.name, world: t.world, style: !!s.json.base });
      const { look, e } = await looks.get(f) ?? {}; if (look) addHD(s.id, root(f), look); else if (e) entry.warnings.push({ theme: f, message: `HD: ${say(e)}` }); // the theme stands without it, in 3D
    } catch (e) {
      if (set) { delete THEMES[sid]; packed.delete(sid); roots.delete(sid); own.delete(sid); entry.themes = entry.themes.filter(t => t.id !== sid); }
      if (named) { delete WORLDS[named]; worlds.delete(named); }
      problem(f, `${f}/theme.json: ${say(e)}`);
    }
  }
}

// Leaves a pack's theme out, with its reason on its pack's line: its styles in the pack go with it, and its world when
// no theme is left in it. Throws for a shipped theme (nothing changes).
export function dropTheme(id, message) {
  const p = packed.get(id);
  if (!p) throw new Error(`dropTheme: ${id} is not a pack's theme`);
  if (!THEMES[id]) return;
  const { world } = THEMES[id], entry = PACKS.get(p.pack);
  delete THEMES[id]; dropHD(id);
  entry.themes = entry.themes.filter(t => t.id !== id);
  entry.problems.push({ theme: p.folder, message: String(message) });
  for (const t of Object.values(THEMES)) if (t.artOf === id && packed.has(t.id)) dropTheme(t.id, `its base ${p.folder} is left out`);
  if (!SHIPPED_WORLDS.has(world) && !Object.values(THEMES).some(t => t.world === world)) delete WORLDS[world];
}

// Records what a pack's theme holds that this version of the app leaves out (a frame it does not know), on its pack's
// line; the theme stays. Throws for a shipped theme (nothing changes).
export function warnTheme(id, message) {
  const p = packed.get(id);
  if (!p) throw new Error(`warnTheme: ${id} is not a pack's theme`);
  PACKS.get(p.pack).warnings.push({ theme: p.folder, message: String(message) });
}

// A frame function behind the second net: when it throws under a pack's theme, that theme is left out and the hall
// goes back to Ordo Administratum (the next frame draws with it); under a shipped theme it throws as before.
export const guarded = draw => function (...args) {
  try { return draw.apply(this, args); } catch (e) {
    if (!packed.has(T.id)) throw e;
    console.error(`theme ${T.id}: ${say(e)}`);
    dropTheme(T.id, `drawing: ${say(e)}`);
    setTheme('tier2');
  }
};

// ---- the packs at start --------------------------------------------------------------------------------------------
// The packs in the themes folder, as the backend lists and serves them (packs.rs, docs/remote-api.md), loaded after the
// shipped themes: the list from `theme_packs`, each file from `theme_pack_file` (raw bytes) on the host, from the
// asset route /themes/<dir>/<path> on the phone. The backend is the guard on paths; a file it will not serve is a
// missing one (ENOENT). A call that has not settled in 10 s fails, so a hung backend cannot hang the start; when the
// list fails, the app starts with the shipped themes. No backend (the tools, the tests): no packs.
const LIMIT = 10_000;
const bounded = run => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('timed out')), LIMIT), done = f => v => { clearTimeout(t); f(v); };
  Promise.resolve().then(run).then(done(ok), done(no));
});
const absent = () => Object.assign(new Error('not found'), { code: 'ENOENT' });
const url = (dir, path) => `/themes/${[dir, ...path.split('/')].map(encodeURIComponent).join('/')}`;
export const readPack = (dir, path) => bounded(() => (REMOTE
  ? fetch(url(dir, path), { credentials: 'same-origin' }).then(async r => {
    if (r.status === 404) throw absent();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  })
  : invoke('theme_pack_file', { path: `${dir}/${path}` }).then(b => new Uint8Array(b), e => { throw e === 'not found' ? absent() : new Error(say(e)); })));

await loadPacks(await bounded(() => invoke('theme_packs')).catch(() => []), readPack);
