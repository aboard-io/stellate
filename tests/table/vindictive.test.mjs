// The vindictive piano (ui/table/things/boot/start.json): four bars played well, then an axe. A string that snaps frees the boot, its kick
// frees the anvil, and that jars the tuner on to its next pin. Nothing but distance says who hears whom.
//   S88_ENGINE_DIR=build/mine node --test tests/table/vindictive.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { start, T, peak } from './harness.mjs';
const p = T.START.find(x => x.id === 'vindictive'), s = T.state(p), six = 60 / p.brings.bpm / 4, WHO = { 2: 'axe', 3: 'boot', 4: 'anvil', 5: 'tuner' };
const worn = (e, what) => { const l = e.call('tabletopWorn', 0, 0, 0); let n = 0; for (let i = 0; i < l.length; i += 3) n += T.WORN[l[i]] === what; return n; };

test('each machine stands where the start says', () => { for (const q of p.things) { const t = T.at(s, q.slot); assert(Math.hypot(t.x - q.x, t.y - q.y) < 0.1, `the ${q.kind} was pushed aside`); } });
test('four bars whole and dry; a chop that breaks nothing frees nothing; a string that goes sets off all three, in their order', async () => {
  const e = await start(s, { note: null, bars: p.bars, bpm: p.brings.bpm }), first = e.render(63 * six); assert(peak(first) > 0.05, 'it plays');
  assert.equal(e.call('tabletopWorn', 0, 0, 0).filter((v, i) => i % 3 === 0 && T.WORN[v] === 'string').length, 0); assert.equal(worn(e, 'leg'), 0);
  const strokes = () => Object.keys(WHO).map(i => e.status().tabletop.things[i][3 + 4]), at = []; let was = strokes(), gone = 0, chops = 0;
  for (let t = 63; t < 8 * 16; t += 0.5) {
    e.render(six / 2); const now = strokes(); let snapped = worn(e, 'string') > gone; gone = Math.max(gone, worn(e, 'string'));
    now.forEach((v, k) => { if (v !== was[k]) { at.push([WHO[k + 2], t]); if (k === 0 && !snapped) ++chops; } }); was = now; if (snapped) at.push(['snap', t]);
  }
  assert(chops > 0, 'it chops in vain first'); const names = at.map(q => q[0]).filter(n => n !== 'axe'), i = names.indexOf('snap'); assert.equal(i, 0, 'nothing before a string goes: ' + names);
  assert.deepEqual(names.slice(0, 4), ['snap', 'boot', 'anvil', 'tuner'], at.map(q => q.join(' ')).join(', '));
});
test('and the leg it kicks gives way before the end', async () => { const e = await start(s, { note: null, bars: p.bars, bpm: p.brings.bpm, from: 25 }); e.render(0.2); assert(e.status().tabletop.things[0][3 + 2] & 4, 'the hind leg'); });
