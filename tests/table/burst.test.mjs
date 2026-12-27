// Many blows of a hand at once, on every instrument that can be hit: none is lost, none is too much, and none leaves it ringing for good.
import test from 'node:test';
import assert from 'node:assert/strict';
import { db, peak, rms, start, table } from './harness.mjs';

for (const [kind, set] of [['trombone', {}], ['clarinet', {}], ['cello', {}], ['guitar', {}], ['snare', {}], ['marimba', {}]]) test(kind + ': twelve blows in a moment are twelve', async () => {
  const go = async (n, gap) => {
    const e = await start(table([[kind, 0, 0, set], ['out', 60, 0]], [[0, 0, 1, 0]]), { note: null }); e.render(0.3); const parts = [];
    for (let i = 0; i < n; ++i) { assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.3 + 0.03 * i, 0.5), true); if (gap) parts.push(e.render(gap)); }
    const after = e.render(1.5); parts.push(after); let sum = 0; for (const p of parts) sum += rms(p) ** 2 * p.L.length; return { loud: 10 * Math.log10(sum + 1e-12), peak: Math.max(...parts.map(peak)), end: db(rms(e.render(4), 48000 * 3)) };
  };
  const one = await go(1, 0), quick = await go(12, 0.02), once = await go(12, 0);
  console.log(`  ${kind}: one ${one.loud.toFixed(1)} dB; twelve in a quarter second ${quick.loud.toFixed(1)}; twelve at once ${once.loud.toFixed(1)}, peak ${once.peak.toFixed(2)}, afterwards ${once.end.toFixed(0)}`);
  assert(quick.loud > one.loud + 6, 'quick blows are lost'); assert(once.loud > one.loud + 4, 'blows at one moment are lost'); assert(once.peak < 4 && quick.peak < 4); assert(once.end < -60, 'it rings on at ' + once.end);
});
