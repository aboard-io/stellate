// THE RACKS' LAMPS (ui/kit/rack-signals.js, ui/kit/rack-faces.js): what the page works out of a patch's control side is
// what the machine does (the core's interpreter, which the engine matches to the last bit), for every lamp of every rack
// that ships, and every module has one; a lamp that would have to guess says it cannot know.
//   node tests/rack-lamps.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
const root = new URL('../', import.meta.url), text = f => readFileSync(new URL(f, root), 'utf8');
for (const f of ['ui/kit/rack-signals.js', 'ui/kit/rack-faces.js']) require(new URL(f, root).pathname);
const { S88Racks: R, S88Micro: M, S88RackSignals: X, S88RackFaces: F } = window, data = JSON.parse(text('ui/spl/racks.json'));
const lib = async n => (data.libs[n] ? text('ui/spl/libraries/' + data.libs[n]) : null);
const NOTE = 48, SECS = 1.1, OFF = 0.8, f0 = 440 * 2 ** ((NOTE - 69) / 12);
/** the output PROBE of G as the machine makes it, a value every 1/100 s */
function machine(g, probe) {
  const need = new Set(['out']), wires = g.wires.filter(w => w.to !== 'out').concat([{ from: probe.node, out: probe.port, to: 'out', in: 0 }]);
  const go = id => { for (const w of wires) if (w.to === id && !need.has(w.from)) { need.add(w.from); go(w.from); } }; go('out');
  const c = M.compile({ knobs: g.knobs, nodes: g.nodes.filter(n => need.has(n.id) || n.type === 'IN'), wires: wires.filter(w => need.has(w.to)) }, 'T'); if (!c.ok) return null;
  const m = M.machine(c.prog, 48000 / f0, { gate: 1, vel: 0.8, voice: 1 }), z = new Float32Array(480), out = [];
  for (let t = 0; t < SECS - 1e-9; t += 0.01) { if (Math.abs(t - OFF) < 1e-6) m.note(0, 0.8); out.push(m.run(z, z, [0, 0, 0, 0]).L[479]); }
  return out;
}
let lamps = 0, blind = new Set(), agreed = 0, seen = new Set();
for (const r of data.racks.filter(x => !process.env.RACK || x.id === process.env.RACK)) {
  const b = await R.run(text('ui/spl/racks/' + r.id + '.spl'), { lib }); assert(b.ok, r.id);
  const g = b.built[0].graph;
  for (const m of R.rackOf(g).modules) { assert(F.lamps(m, g).length, r.id + ' ' + m.name + ' has a lamp'); }
  for (const m of R.rackOf(g).modules) for (const l of F.lamps(m, g)) {
    const key = m.name.replace(/ \d$/, '') + ' ' + l.of; if (seen.has(r.id + key)) continue; seen.add(r.id + key); ++lamps;
    if (l.set != null || l.kind === 'key' || l.kind === 'level') continue; // (how loud a sound is, the engine says)
    // (the engine tells what the page cannot: ui/kit/rack-lamps.js; the first of a lamp's outputs stands for the others here)
    const at = l.at[0]; if (!at) continue;
    const mine = X.reader(g, [at], { note: NOTE, vel: 0.8 }), a = []; if (mine.chance[0]) { blind.add(key); continue; }
    for (let i = 0; i < Math.round(SECS * 100); i++) a.push(mine.to((i + 1) * 0.01 - 1 / 48000, i >= Math.round(OFF * 100) ? 0 : 1)[0]);
    if (a.every(Number.isNaN)) { blind.add(key); continue; }
    const its = machine(g, at); if (!its && g.nodes.some(n => /^MODEL/.test(n.type))) continue; // (a model is the engine's alone)
    assert(its, 'the machine runs ' + r.id + ' ' + key);
    // (a stage's edge may fall a step to either side; a cutoff is a ratio, and falls fast: a twentieth of an octave)
    const off = a.filter((v, i) => Number.isFinite(v) && ![i - 1, i, i + 1].some(k => k >= 0 && k < its.length && Math.abs(its[k] - v) < (l.kind === 'cut' ? 0.12 + 0.04 * Math.abs(v) : 0.12))).length;
    if (process.env.SAY || off > 2) console.log(r.id, key, 'off', off, off > 2 ? '\n  page    ' + a.map(v => v.toFixed(1)).join(' ') + '\n  machine ' + its.map(v => v.toFixed(1)).join(' ') : '');
    assert(off <= 2 || process.env.SAY, r.id + ' ' + key); ++agreed;
  }
}
assert(agreed > 100 || process.env.RACK, 'the lamps were compared: ' + agreed);
console.log('ok', lamps, 'lamps,', agreed, 'as the machine has them; not to be known on the page:', [...blind].sort().join(', '));
