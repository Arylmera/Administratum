// The HD view's figures: eased where they stand and turn, posed by what they do, dressed by their livery (livery.js).
import { inksOf } from '../livery.js';
import { linear } from './boxes.js';

export const FIGURES = ['scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS'];
export const SHOULDER = { scribe: 31, scribe_sit: 28.5, adept: 21.4, watch: 31.8, MAGOS: 33 }; // the height the arms turn at, art px
const REACH = 4; // how far a seated scribe draws up to its desk, so its hands lie on the page or the keys, art px
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// put: instances.js. -> draw(figures of stage3d.js, t, dt: seconds, alive: the Liveliness amount) -> where each stands
export function makeFigures(put) {
  const folk = new Map();
  // a colour of the livery in one float (material.js dye): its three linear channels as square roots, a byte each
  const dye = hex => linear(hex).reduce((n, x) => n * 256 + Math.round(255 * Math.sqrt(Math.min(1, x))), 0);
  const dressOf = f => { const k = inksOf(f, f.a.sash); return { tint: [k.cloth, k.cowl, k.border, k.stole].map(dye), storm: dye(k.storm), level: k.level / 3 }; };
  function person(f, t, dt, alive) {
    const id = f.a.id ?? f.a; let p = folk.get(id); const lying = f.y > 0, sit = !!f.seat && f.kind === 'scribe' || lying;
    if (!p || Math.hypot(p.x - f.x, p.z - f.z) > 90) folk.set(id, p = { x: f.x, z: f.z, rot: f.rot * Math.PI / 2, amt: 0, ph: 0, seed: rnd(folk.size * 7.3 + 1), hy: 0, hp: 0, al: 0, ar: 0, pen: 0, ink: rnd(folk.size * 3.1 + 2) * 46 });
    p.seen = t; const e = Math.min(1, dt * 14), x0 = p.x, z0 = p.z; p.x += (f.x - p.x) * e; p.z += (f.z - p.z) * e;
    const walk = f.a.pose === 'walk', v = Math.hypot(p.x - x0, p.z - z0), to = walk && v > 0.05 ? Math.atan2(f.x - x0, f.z - z0) : f.rot * Math.PI / 2; let d = (to - p.rot) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; p.rot += d * Math.min(1, dt * 9);
    p.ph += v * 0.32; p.amt += ((walk ? 1 : 0) - p.amt) * Math.min(1, dt * 8);
    const s = t + p.seed * 60, busy = f.a.s?.status === 'busy' || (f.a.h && f.seat), g = f.gesture; let hy = 0.22 * Math.sin(s * 0.31) * Math.sin(s * 0.17), hp = 0, al = 0, ar = 0;
    if (sit && busy) { hp = 0.2 + 0.05 * Math.sin(s * 0.9); hy = 0.16 * Math.sin(s * 0.6); ar = 0.05 * Math.sin(s * 9) * (Math.sin(s * 0.8) > -0.3 ? 1 : 0); al = 0.04 * Math.sin(s * 7 + 1) * (Math.sin(s * 0.5) > 0 ? 1 : 0); }
    if (lying) hp = 0.5; if (g === 'think') { hp = 0.12; ar = 0.75; } else if (g === 'wonder') { hy = 0.6 * Math.sin(s * 1.4); hp = -0.25; al = 0.35; } else if (g === 'stretch') { al = ar = 1.7; hp = -0.35; }
    if (f.a.s?.status === 'waiting') ar = 1.5 + 0.12 * Math.sin(s * 4) * alive;
    const writes = sit && !lying && busy && !g && f.a.s?.status !== 'waiting'; p.pen += ((writes ? 1 : 0) - p.pen) * Math.min(1, dt * 5); if (writes) p.ink += dt * 6.5 * alive * (Math.sin(s * 0.37) > 0.8 ? 0.08 : 1); // it stops now and then to think
    const k = Math.min(1, dt * 7); p.hy += (hy * (alive ? 1 : 0.3) - p.hy) * k; p.hp += (hp - p.hp) * k; p.al += (al - p.al) * k; p.ar += (ar - p.ar) * k;
    const name = f.kind === 'scribe' ? (sit ? 'scribe_sit' : 'scribe') : f.kind;
    const near = sit && !lying ? REACH * (1 - p.amt) : 0; // drawn in to its desk
    put(name, { u: p.x + near * Math.sin(p.rot), y: 0, v: p.z + near * Math.cos(p.rot), rot: p.rot, seed: p.seed, ...dressOf(f), A: p.pen > 0.01 && p.amt < 0.05 ? [p.ink, -p.pen, p.hy, p.hp] : [p.ph, p.amt, p.hy, p.hp], B: [p.al, p.ar, alive * Math.sin(s * 1.5)] });
    return { ...p, name, r: f.kind === 'adept' ? 13 : 17 };
  }
  return (figures, t, dt, alive) => { const people = figures.map(f => person(f, t, dt, alive)); for (const [id, p] of folk) if (p.seen !== t) folk.delete(id); return people; };
}
