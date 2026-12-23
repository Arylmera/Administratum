// The endless CSS animations move with the hall's frames: node ui/cssanim.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepCss } from './cssanim.js';

const a = [{ animationName: 'pulse', currentTime: 100 }, { animationName: 'doze', currentTime: null }, { animationName: 'card-in', currentTime: 5 }, { currentTime: 7 }];
stepCss(0.5, { getAnimations: () => a });
assert.deepEqual(a.map(x => x.currentTime), [600, 500, 5, 7], 'the endless ones only, each from where it stood');
stepCss(0.5, {}); // a browser without getAnimations

// declared paused, or they would run on their own too
const css = readFileSync(new URL('./css/hall.css', import.meta.url), 'utf8');
for (const name of ['pulse', 'doze']) {
  const uses = css.match(new RegExp(`animation: ${name} [^;]*`, 'g'));
  assert.ok(uses?.length && uses.every(u => u.endsWith(' paused')), `${name}: paused in hall.css`);
}
console.log('cssanim: ok');
