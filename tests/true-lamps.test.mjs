// What the lamps and needles of the instruments are worked out from (ui/kit/true-lamps.js): a needle as a VU meter's, however many
// pictures a second; the West Distributor's dials as its rack turns them; the voices' lamps from the engine's word; the drone's bands.
//   node tests/true-lamps.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
const root = new URL('../', import.meta.url), text = f => readFileSync(new URL(f, root), 'utf8');
for (const f of ['ui/kit/true-lamps.js', 'ui/kit/rack-signals.js']) require(new URL(f, root).pathname);
const T = window.S88True, near = (a, b, d, what) => assert(Math.abs(a - b) <= d, what + ': ' + a + ', ' + b);

// ---- the needle: 99 in a hundred within 0.3 s, 1 to 1.5 in a hundred past it, and the same at any picture rate
{ const at = (hz, secs) => { const n = T.needle(); for (let i = 0; i < Math.round(secs * hz); ++i) n.to(1, 1 / hz); return n.v; };
  near(at(1000, 0.3), 0.99, 0.01, 'a VU needle at 0.3 s'); for (const hz of [10, 30, 60]) near(at(hz, 0.3), at(1000, 0.3), 1e-6, hz + ' pictures a second');
  let top = 0; for (let ms = 0; ms < 1000; ++ms) top = Math.max(top, at(1000, ms / 1000)); assert(top > 1.01 && top < 1.015, 'past it by ' + top);
  const n = T.needle(); n.to(1, 0.3); n.to(0, 0.3); near(n.v, 0, 0.02, 'as quick to fall'); n.to(0, 5); assert.equal(n.v, 0, 'and it comes to rest'); assert.equal(n.at(0.4), 0.4); }
near(T.loud(0.25), 1, 1e-9, 'the end of the scale is -12 dBFS'); near(T.rms(Float32Array.from({ length: 4800 }, (_, i) => Math.sin(i / 48 * 2 * Math.PI))), Math.SQRT1_2, 1e-4, 'the level of a full sine');

// ---- which voices sound: the engine's word, and none where it says nothing
{ const M = window.S88, was = M.activity; M.activity = [[0, 0], [0.4, 0.13, 0.15, 0, 0], [0, 0]];
  assert.deepEqual([0, 1, 2, 3, 4].map(i => T.sounds(1, i)), [true, false, true, false, false]); assert.equal(T.sounds(0), false); assert.equal(T.sounds(1), true); assert.equal(T.alone(1), true);
  M.activity[2][1] = 0.05; assert.equal(T.alone(1), false, 'another still falls'); M.activity = undefined; assert.equal(T.sounds(1), null, 'nobody says'); assert.equal(T.alone(1), false); M.activity = was; }

// ---- the West Distributor: every voltage and gate as the rack's own control side makes it
{ const { S88Racks: R, S88RackSignals: X, S88WestLab: Lab, S88WestDistributorDsp: D, S88LabStore: Store } = window, data = JSON.parse(text('ui/spl/racks.json')), lib = async n => (data.libs[n] ? text('ui/spl/libraries/' + data.libs[n]) : null);
  let far = 0, compared = 0; const f0 = 440 * 2 ** ((24 - 69) / 12);
  for (const id of Object.keys(D.PRESETS)) for (const running of [1, 0]) {
    const s = Store.state('west', { labs: {} }) || {}; const st = JSON.parse(JSON.stringify(D.applyPreset({ ...JSON.parse(JSON.stringify(s)) }, id) || s)); st.running = running; st.rates = st.rates.map(r => Math.min(r, 0.09)); // (slow enough to be seen, on the lowest note)
    const b = await R.run(text('ui/spl/racks/west-distributor.spl'), { lib }); assert(b.ok, b.error); const g = JSON.parse(JSON.stringify(b.built[0].graph)); Lab.dial(g, st, null);
    const probes = [0, 1, 2, 3].flatMap(c => [...'ABCDE'].map(o => ({ node: 'dial' + (c + 1) + '.v' + o, port: 0 }))).filter(q => g.nodes.some(n => n.id === q.node)); assert(probes.length >= 16, 'the rack has its voltages: ' + probes.length);
    const read = X.reader(g, probes, { note: 24 }), rt = D.rest(st, D.createRuntime()); let was = 0;
    for (let i = 1; i <= 40; ++i) { const now = i * 0.11, its = read.to(now, 1); D.rackTick(st, rt, now - was, f0); was = now;
      probes.forEach((q, k) => { const mine = rt.volts[q.node[4] - 1]['ABCDE'.indexOf(q.node.at(-1))]; if (!Number.isFinite(its[k])) return; ++compared; far = Math.max(far, Math.abs(mine - its[k])); }); } }
  console.log('  the dials:', compared, 'voltages, the farthest', far.toFixed(4)); assert(compared > 3000); assert(far < 0.03, 'the page and the rack agree: ' + far);
  // (too fast to be seen: what it comes to on the whole)
  { const st = JSON.parse(JSON.stringify(Store.state('west'))), slow = D.createRuntime(), quick = D.createRuntime(), sum = Array(20).fill(0), gate = [0, 0, 0, 0]; st.running = 1; st.rates = [1, 1, 1, 1]; for (let i = 0; i < 1000; ++i) { D.rackTick(st, slow, 0.001); slow.volts.flat().forEach((v, k) => { sum[k] += v / 1000; }); slow.lpg.forEach((v, k) => { gate[k] += v / 1000; }); }
    D.rackTick(st, quick, 1, 100); assert(quick.fast.every(Boolean) && !slow.fast.some(Boolean)); quick.volts.flat().forEach((v, k) => near(v, sum[k], 0.003, 'voltage ' + k)); quick.lpg.forEach((v, k) => near(v, gate[k], 0.003, 'gate ' + k)); }
  const st = Store.state('west'), rt = D.createRuntime(); D.rackTick(st, rt, 0.3); D.rest(st, rt); assert([...rt.lpg, ...rt.pulseFlash, ...rt.leadVolt, ...rt.outLevel, ...rt.volts.flat()].every(v => v === 0), 'all out when nothing sounds');
  D.rackTick(st, rt, 0.3); const loud = Math.max(...rt.outLevel); st.master *= 0.3; D.rackTick(st, rt, 0); assert(Math.max(...rt.outLevel) < loud * 0.5, 'the master turned down'); }

// ---- the drone's thirteen bands
{ require(new URL('ui/drone-voices.js', root).pathname); const D = window.S88DroneVoices, hz = i => 20 * 1000 ** ((i + 0.5) / 96), at = (f, db) => D.bandLevels(96, i => (Math.abs(Math.log2(hz(i) / f)) < 0.06 ? db : -120), hz);
  D.BANDS.forEach((f, b) => { const l = at(f, -20); assert.equal(l.indexOf(Math.max(...l)), b, f + ' Hz'); near(l[b], 0.1, 1e-6, 'its height'); }); assert(at(100, -200).every(v => v === 0), 'silence is nothing'); }
console.log('true lamps: all well');
