// The liveries (livery.js): a figure's colours tell its model and its rank, the same in every view.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { T, setTheme } from './theme.js';
import './themes.js';
import { familyOf, ownOf, inksOf } from './livery.js';

const fig = (model, rank, over = {}, kind = 'scribe') => ({ kind, rank, over, a: { s: { context: { model } } } });
setTheme('tier2');
assert.equal(familyOf('claude-fable-5'), 'fable');
assert.equal(familyOf('claude-opus-5-5'), null, 'the other models wear their rank alone');
for (const none of [undefined, null, '']) assert.equal(familyOf(none), 'unknown', `no model: ${none}`);

// each model its own storm, and none of them another's
const storms = [['claude-opus-5-5', 'high'], ['claude-fable-5', 'high'], ['claude-sonnet-5', 'standard'], ['claude-haiku-4-5', 'novice'], [null, 'standard'], ['gemini-4-carbon', 'high']].map(([m, r]) => inksOf(fig(m, r)).storm);
assert.equal(new Set(storms).size, 6, `six storms: ${storms}`);
assert.equal(inksOf({ kind: 'adept', rank: 'novice', over: {}, a: { h: { model: 'fable' } } }).storm, storms[1], "a helper's own model, not its owner's");
assert.equal(inksOf({ kind: 'adept', rank: 'novice', over: {}, a: { h: { context: { model: null } }, s: { context: { model: 'claude-fable-5' } } } }).storm, storms[4], 'a helper not known yet does not borrow');

// the rank shows as ornaments, and a model not known yet has none
assert.deepEqual(['novice', 'standard', 'high'].map(r => inksOf(fig('claude-opus-5-5', r)).level), [1, 2, 3]);
assert.equal(inksOf(fig(null, 'high')).level, 0);
// the palette the other views draw in is the one the HD view dyes with
const own = inksOf(fig('claude-opus-5-5', 'standard', { r: '#123456', R: '#654321' }));
assert.deepEqual([own.cloth, own.cowl], ['#123456', '#654321']);
assert.equal(inksOf(fig('claude-opus-5-5', 'standard'), '#00ff00').stole, '#00ff00', "the stole: its department's");
assert.equal(inksOf(fig('claude-opus-5-5', 'standard')).stole, T.px.y);

// a model's own robe: the 40k worlds only
assert.ok(ownOf('claude-fable-5', 'robe').x && ownOf('claude-fable-5', 'adept').x && ownOf(null, 'robe').r);
setTheme('cyber'); assert.equal(T.id, 'cyber'); assert.deepEqual(ownOf('claude-fable-5', 'robe'), {}, 'another world keeps its own dress'); setTheme('tier2');

// the storm's code: the Blender kit, the shader and no other glowing piece may use it
const text = p => readFileSync(new URL(p, import.meta.url), 'utf8'), py = readdirSync(new URL('../tools/hd_art/', import.meta.url)).filter(f => f.endsWith('.py') && f !== 'tex.py').map(f => text(`../tools/hd_art/${f}`)).join('\n');
const [, lo, hi] = text('./hd/material.js').match(/vGlow > (\.\d+) && vGlow < (\.\d+)/), glows = [...py.matchAll(/ext\(e=([\d.]+)/g)].map(m => +m[1]);
assert.ok(glows.length > 15, `glowing pieces read: ${glows.length}`);
assert.match(py, /STORM = \.7\b/, 'the kit names it'); assert.ok(+lo < 0.7 && 0.7 < +hi);
assert.deepEqual(glows.filter(e => e > +lo - 0.02 && e < +hi + 0.02), [], 'no plain glow in the storm range: it would show a storm');
console.log('livery: ok');
