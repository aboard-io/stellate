// A piano string that snaps lets go of what it held (docs/PHYSICS.md, "What a blow does to what plays").
//   S88_ENGINE_DIR=build/mine node --test tests/table/snap.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { T, start, table, rms, db, same, SR } from './harness.mjs'; import { worn } from './machines.mjs';
const lines = readFileSync(new URL('../../src/stellate88/table/PianoScale.h', import.meta.url), 'utf8').match(/\{ -?[\d.]+f, .*?\}/g).map(x => x.match(/-?[\d.]+(?=f)/g).map(Number));
const middle = k => { const [a, b, c, d] = lines[k - 21]; return [(a + c) / 2, (b + d) / 2]; };
const grand = (flings, wear = []) => { const s = table([['piano', 0, 0, { LID: 100, WEAR: 100 }]], [], { from: 'KEYS', chosen: 0 }); s.things[0].worn = wear; return T.state({ ...s, flings, bars: 4 }); };
const go = s => start(s, { bars: 8, note: null }), lost = e => { const l = worn(e).filter(q => q[0].startsWith('string')); return l.length; };
/** a coin on one string that has little left; what is heard in the first tenth of a second is that, less the coin on a sound one */
const snaps = async k => {
  const [x, y] = middle(k), f = [[4, 2, x, y, 95, 0, 0, -170, 0, 0, 0]], [a, b] = [await go(grand(f, [['fray', k, 99]])), await go(grand(f))], p = a.render(0.7), q = b.render(0.7);
  assert(lost(a) > 0, `${k} is gone`); assert.equal(lost(b), 0, 'a coin does nothing to a sound one');
  return { p, loud: db(rms({ L: p.L.map((v, i) => v - q.L[i]), R: p.R.map((v, i) => v - q.R[i]) }, Math.round(0.5 * SR), Math.round(0.6 * SR))), e: a };
};
test('a bass string is a cannon and a top one a tick, and it is the same twice', async () => {
  const [low, again, high] = [await snaps(28), await snaps(28), await snaps(96)]; assert(low.loud > high.loud + 3, `${low.loud} dB and ${high.loud}`); same(low.p, again.p);
});
test('under an axe they go one after another, and the next round has them all again', async () => {
  const e = await go(grand([[4, 4, -60, 0, 140, 0, 0, -900, 0, 0, 0]])), n = []; e.render(0.5); for (let i = 0; i < 30; ++i) { e.render(0.02); n.push(lost(e)); }
  assert(n.at(-1) > 4, `${n.at(-1)} are gone`); assert(new Set(n.filter(v => v)).size >= 3, 'not all at once: ' + n); e.render(7.1); assert.equal(lost(e), 0, 'whole again');
});
