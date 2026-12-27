// HANDS AT THE SEXTANT (docs/SEXTANT.md). One who knows nothing presses New sound; one who knows what they want asks for it in words;
// one who knows FM builds a sound they have in their head. What each did, how long it takes a hand, and what came of it.
//   node tools/compose/sextant.cjs [new sounds of each kind]
'use strict';
const w = s => process.stdout.write(s + '\n');
require('../../tests/headless.js').boot();
const W = globalThis.window, X = W.S88Sextant, V = W.S88SextantVoice, Store = W.S88LabStore, many = +(process.argv[2] || 24);
// (a press is 1.2 s with finding the button, a pull 1.8, hearing what came of it 1.5)
const PRESS = 1.2, PULL = 1.8, HEAR = 1.5, db = x => 20 * Math.log10(x + 1e-9), mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];
const like = (s, key) => { const c = V.bright(s, { key, secs: 3, hold: 1, n: 120 }), top = Math.max(...c.loud), at = c.loud.indexOf(top) * c.step, k = Math.round(.9 / c.step); let p = 0, q = 0; c.bright.forEach((v, i) => { p += v * c.loud[i]; q += c.loud[i]; }); const l = V.spectrum(V.waves(s, V.curves(s, { key, secs: 3, hold: 1, n: 60 }).g.map(g => g[Math.max(1, c.loud.indexOf(top))]), { key }).out, 16); const all = l.reduce((a, x) => a + x.amp ** 2, 0), off = l.filter(x => Math.abs(x.at - Math.round(x.at)) > .06).reduce((a, x) => a + x.amp ** 2, 0); const last = c.loud.findLastIndex(v => v > top / 10) * c.step; return { at, last, held: db(c.loud[k] / top), bright: p / q, off: off / all }; };
// what each kind has to be, for a person to call it that
const IS = { keys: x => x.at < .15 && x.held < -2 && x.off < .1, bells: x => x.at < .1 && x.held < -1, bass: x => x.at < .15 && x.off < .1, plucks: x => x.at < .1 && x.held < -6, strings: x => x.at > .05 && x.held > -4 && x.off < .1, blown: x => x.at > .02 && x.held > -5 && x.off < .15, drums: x => x.at < .06 && x.held < -15, strange: () => true };
w('A person who knows nothing: New sound, until one is what its button says');
for (const f of X.FAMILIES) {
  const key = X.HOME[f.id] || 60, tries = [], bright = []; let since = 1, good = 0; for (let n = 1; n <= many; ++n) { const x = like(X.make(f.id, n * 37), key); bright.push(x.bright); if (IS[f.id](x)) { ++good; tries.push(since); since = 1; } else ++since; }
  w(`  ${f.id.padEnd(8)} ${String(good).padStart(2)} of ${many}   ${(mid(tries) * (PRESS + HEAR)).toFixed(1)} s   worst ${(Math.max(...tries) * (PRESS + HEAR)).toFixed(1)} s   brightness ${Math.min(...bright).toFixed(1)} to ${Math.max(...bright).toFixed(1)}`);
}
w('A person who can say it: one slider, and what it did');
const ASK = [['bright', 1, x => x.bright, 1], ['bright', -1, x => x.bright, -1], ['metal', 1, x => x.off, 1], ['metal', -1, x => x.off, -1], ['long', 1, x => x.last, 1], ['long', -1, x => x.last, -1], ['soft', 1, x => x.at, 1], ['far', 1, x => x.bright, -1]];
for (const [what, by, of, way] of ASK) { let ok = 0, same = 0; for (const p of X.PRESETS) { const key = X.HOME[p.family] || 60, s = p.make(), a = of(like(s, key)), b = of(like(X.moved(s, what, by * .6), key)), d = (b - a) * way; if (process.env.LOG && d < -1e-3) w('    ' + p.id + ' ' + a.toFixed(3) + ' to ' + b.toFixed(3)); if (d > 1e-3) ++ok; else if (d > -1e-3) ++same; } w(`  ${(by > 0 ? 'more ' : 'less ') + what}`.padEnd(16) + `${ok} of 32 went that way, ${same} stood still, ${32 - ok - same} went the other   ${PULL} s`); }
w('A person who knows FM: a bright tine over a soft body, from Glass Tines, by hand and by numbers');
{
  let s = Store.state('sextant'), n = 0; const go = (act, a) => { const r = Store.change('sextant', s, act, a); if (r.no) throw new Error(r.no); s = r.state; ++n; };
  go('use', { value: 'felt-upright' }); go('ratio', { op: 2, value: 14 }); go('shape', { what: '2', stage: 2, rate: 20, level: -20 }); go('move', { what: 'alive', by: .3 }); go('set', { control: 'op2.touch', value: 7 }); w(`  ${n} acts, ${(n * PULL).toFixed(1)} s; every number of the voice is under All settings: ${Store.get("sextant").keys(s).length} of them`);
}
process.exit(0);
