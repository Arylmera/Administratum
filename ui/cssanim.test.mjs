// The endless CSS animations move with the hall's frames: node ui/cssanim.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepCss } from './cssanim.js';

const a = [{ animationName: 'pulse', currentTime: 100 }, { animationName: 'doze', currentTime: null }, { animationName: 'card-in', currentTime: 5 }, { currentTime: 7 }];
stepCss(0.5, { getAnimations: () => a });
assert.deepEqual(a.map(x => x.currentTime), [600, 500, 5, 7], 'the endless ones only, each from where it stood');
stepCss(0.5, {}); // a browser without getAnimations

// declared paused, or they would run on their own too
const css = ['hall', 'panels'].map(f => readFileSync(new URL(`./css/${f}.css`, import.meta.url), 'utf8')).join('\n');
for (const name of ['pulse', 'doze', 'flicker']) {
  const uses = css.match(new RegExp(`animation: ${name} [^;]*`, 'g'));
  assert.ok(uses?.length && uses.every(u => u.endsWith(' paused')), `${name}: declared paused`);
}
console.log('cssanim: ok');
