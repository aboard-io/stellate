// THE SEXTANT (docs/SEXTANT.md): its unit in the engine (src/stellate88/UnitSextant.cpp) against the sums its page draws by
// (ui/os/core/sextant-voice.js), its sounds, its moves, the ones it makes, and the whole of it in a rack.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, C, Doc, Hosts, M, MC, R, SR, clone, engine, init, mountRack, peak, rms } from './hosts-kit.mjs';
const X = window.S88Sextant, V = window.S88SextantVoice, Store = window.S88LabStore, W = window.S88Wholes, L = window.S88RackLabs;
const design = () => M.song.micro[R.rackAt(M.song, 1).design], here = () => W.list(design().graph).find(x => x.whole.id === 'sextant'), state = () => L.sextant.state(here()), name = () => here().node.mod;
const face = set => C.exec('rack.face', { name: name(), set }), inside = (run, args) => C.exec('rack.inside', { name: name(), run: 'sextant.' + run, args }), put = async () => { await init(3); await mountRack('sextant', 1); await C.exec('track.select', { t: 1 }); const s = clone(M.song); s.tracks[1].sends = [0, 0, 0]; s.tracks[1].mode = 0; Doc.load(s); };
const db = x => 20 * Math.log10(x + 1e-9);
/** a key of what stands in the rack: HOLD of SECS */
const hear = async (key = 60, vel = 100, secs = 1, hold = .5, e = null) => { const q = e || await engine(Hosts.expand(M.song)); q.call('noteOn', 1, key, vel); const a = q.play(hold); q.call('noteOff', 1, key); const b = q.play(secs - hold), o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
/** how loud each twentieth of a second is, in decibels */
const steps = (x, sr = SR) => { const w = sr / 20, out = []; for (let i = 0; i + w <= x.length; i += w) out.push(db(rms(x.subarray(i, i + w)))); return out; };

test('its page draws what the engine plays: the partials and the envelopes', async () => {
  await put(); const plain = { 'lfo.pitch': 0, 'lfo.level': 0 };
  for (const [id, key] of [['glass-tines', 60], ['harbour-bell', 60], ['slate', 48], ['tin-horns', 60], ['ring-road', 60], ['moths-at-a-lamp', 57]]) {
    await inside('use', { value: id }); await face({ smooth: 1, ...plain, ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(k => ['op' + k + '.detune', 7])) }); assert.equal(A.rackError || '', ''); const x = await hear(key), y = V.play(state(), { key, secs: 1, hold: .5 }), a = steps(x), b = steps(y), top = Math.max(...a), gain = top - Math.max(...b);
    let off = 0, n = 0; for (let k = 1; k < 10; ++k) if (a[k] > top - 30) { off = Math.max(off, Math.abs(a[k] - b[k] - gain)); ++n; } const gone = l => l.findIndex((v, k) => k > 9 && v < Math.max(...l) - 30); assert(Math.abs(gone(a) - gone(b)) < 2, id + ' is gone at ' + gone(a) + ', not ' + gone(b)); assert(n > 5 && off < (id === 'moths-at-a-lamp' || id === 'ring-road' ? 4 : 1.8), id + ': its loudness is off by ' + off.toFixed(2) + ' dB');
    const cyc = x.length / SR * V.hzOf(key), bands = z => { const s = z.subarray(4800, 4800 + 8192), p = V.spectrum(s, 8192 / SR * V.hzOf(key)), o = new Float64Array(12); for (const q of p) if (q.at > .2) o[Math.min(11, Math.floor(Math.log2(q.at + 1) * 2))] += q.amp ** 2; const t = o.reduce((u, v) => u + v); return o.map(v => v / t); }, p = bands(x), q = bands(y); assert(cyc > 0); assert(p.reduce((s, v, i) => s + Math.abs(v - q[i]), 0) < .35, id + ': its partials are elsewhere');
  }
});

test('thirty-two sounds, each as loud as another and none too loud', async () => {
  assert.equal(X.PRESETS.length, 32); assert.equal(new Set(X.PRESETS.map(p => p.name)).size, 32); const l = X.PRESETS.map(p => [p.id, db(X.loudness(p.make(), X.HOME[p.family] || 60) / .11)]); for (const [id, d] of l) assert(Math.abs(d) < 1.6, id + ' is ' + d.toFixed(1) + ' dB from the rest');
  await put(); for (const id of ['glass-tines', 'cellar-door', 'wide-meadow', 'fog-signal']) { await inside('use', { value: id }); const p = peak(await hear(60, 127)); assert(p > .03 && p < .9, id + ' peaks at ' + p); }
});

test('a new one is the same for the same number, sounds, and is no copy', () => {
  const t0 = Date.now(); let n = 0;
  for (const f of X.FAMILIES) { const seen = new Set(); for (let k = 1; k <= 8; ++k) { const s = X.make(f.id, k * 911); seen.add(JSON.stringify(s.fm)); const d = db(X.loudness(s, X.HOME[f.id] || 60) / .11); assert(d > -9 && d < 2, f.id + ' ' + k * 911 + ' is ' + d.toFixed(1) + ' dB from the rest'); assert.deepEqual(Store.clone(s), X.read(Store.clone(s))); ++n; } assert.equal(seen.size, 8); }
  assert.deepEqual(X.make('bells', 77), X.make('bells', 77)); assert((Date.now() - t0) / n < 250, 'it takes no time');
});

test('a move does what it is called, says so, and is one step', async () => {
  const mean = s => { const b = V.bright(s, { secs: 1, hold: .8, n: 16 }); let p = 0, q = 0; b.bright.forEach((v, i) => { p += v * b.loud[i]; q += b.loud[i]; }); return p / q; }, loud = s => X.loudness(s), clash = s => { const c = V.curves(s, { n: 20, secs: 1 }), p = V.spectrum(V.waves(s, c.g.map(g => g[2])).out, 16), t = p.reduce((a, q) => a + q.amp, 0); return p.filter(q => Math.abs(q.at * 2 - Math.round(q.at * 2)) > .08).reduce((a, q) => a + q.amp, 0) / t; };
  const rise = s => { const b = V.bright(s, { secs: 1, hold: .9, n: 100 }), top = Math.max(...b.loud); return b.loud.findIndex(v => v > top * .7); };
  for (const id of ['glass-tines', 'tin-horns', 'knuckle', 'wire-harp']) {
    const s = X.PRESETS.find(p => p.id === id).make(), m = (w, by) => X.moved(s, w, by);
    assert(mean(m('bright', 1)) > mean(s) * 1.1 && mean(m('bright', -1)) < mean(s), id + ' brighter'); assert(clash(m('metal', 1)) > clash(s) + .05, id + ' metal'); assert(clash(m('metal', -1)) < .05, id + ' wood is in tune'); assert(loud(m('far', 1)) < loud(s) && mean(m('far', 1)) < mean(s), id + ' further'); assert(rise(m('soft', 1)) > rise(s) + 2, id + ' swelled');
    for (const w of X.MOVES) for (const by of [-1, 1]) { const is = m(w.id, by); assert.deepEqual(is, X.read(Store.clone(is))); if (!Store.same(is, s)) assert(X.told(s, is).length > 8, w.id); assert(loud(is) > loud(s) * .02, id + ' ' + w.id + ' ' + by + ' is silent'); } assert.deepEqual(m('bright', 0), s);
  }
  await put(); const was = Store.clone(state()), d = Doc.history.length; await inside('move', { what: 'metal', by: .8 }); assert.notDeepEqual(state().fm, was.fm); assert.equal(Doc.history.length, d + 1); Doc.undo(); assert.deepEqual(state().fm, was.fm);
});

test('operators are pushed together and pulled apart: a shape that has a number gets it, another is one\'s own', async () => {
  await put(); await inside('use', { value: 'glass-tines' }); assert.equal(state().alg, null); await inside('bend', { from: 5, to: 6 }); assert.equal(state().alg.mods[5], 16); assert(peak(await hear()) > .02, 'and it plays'); await inside('bend', { from: 5, to: 6 }); assert.equal(state().alg, null); assert.equal(state().fm[134], 4, 'algorithm 5 again');
  assert.equal(await inside('bend', { from: 2, to: 2 }), false); assert(A.rackError); await inside('hear', { op: 1 }); await inside('hear', { op: 3 }); assert.equal(await inside('hear', { op: 5 }), false, 'one is heard'); await inside('hear', { op: 1, on: 1 }); await inside('hear', { op: 3, on: 1 }); assert.equal(state().alg, null);
  await inside('ratio', { op: 2, value: 3.5 }); assert(Math.abs(V.ratio(state().fm, 1) - 3.5) < .02); for (const r of [.5, .71, 1, 1.41, 2, 3.14, 7, 13.34, 40]) { const [c, f] = V.nearest(r); assert(Math.abs(Math.log((c || .5) * (1 + f / 100) / r)) < .012, r + ''); }
  await face({ algorithm: 31 }); assert.equal(state().fm[134], 31); await face({ 'op3.level': 40, 'lfo.wave': 'SINE' }); assert.equal(state().fm[142], 4); for (const junk of [null, 7, { fm: 'x', alg: 4 }, { fm: [999, -4, NaN], alg: { mods: [255, 'a'], out: 0, fb: [9] } }]) { const s = X.read(junk); assert.equal(s.fm.length, 155); if (s.alg) assert.equal(s.alg.mods[0] & 1, 0); }
});

test('a held key goes on as its numbers change, its cords reach it, and six keys are six', async () => {
  await put(); await inside('use', { value: 'rosin' }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 60, 100); e.play(.6); const a = rms(e.play(.3)); await inside('move', { what: 'far', by: 1 }); e.call('setSong', JSON.stringify(Hosts.expand(M.song))); const jump = e.play(.3), b = rms(e.play(.3)); assert(b < a * .8 && b > a * .05, 'it is further away: ' + a + ' ' + b); let worst = 0; for (let i = 1; i < 2000; ++i) worst = Math.max(worst, Math.abs(jump[i] - jump[i - 1])); assert(worst < .2, 'with no click: ' + worst); e.call('noteOff', 1, 60); e.play(6); { const p = peak(e.play(.2)); assert(p < 1e-4, 'and ends: ' + p); };
  for (const k of [48, 52, 55, 59, 62, 66]) e.call('noteOn', 1, k, 100); e.play(.5); const x = e.play(.4), lv = []; for (const k of [48, 52, 55, 59, 62, 66]) { const f = 440 * 2 ** ((k - 69) / 12); let c = 0, s = 0; for (let i = 0; i < x.length; ++i) { c += x[i] * Math.cos(2 * Math.PI * f * i / SR); s += x[i] * Math.sin(2 * Math.PI * f * i / SR); } lv.push(Math.hypot(c, s) / x.length); } assert(lv.every(v => v > 4e-4), 'every key sounds: ' + lv);
  const g = clone(design().graph), head = W.headOf(here().node); g.nodes.push({ id: 'far', type: 'NUMBER', x: 0, y: 0, p: { v: -.5 } }); R.wire(g, MC.NODES, { from: 'far', out: 0, to: head + '.i_bright', in: 0 }); const r = R.editOps(M.song, R.rackAt(M.song, 1), g); assert(!r.error, r.error); const before = await hear(60); Doc.dispatch(r.ops, { label: 'CORD' }); const after = await hear(60), high = z => { const p = V.spectrum(z.subarray(16000, 24192), 8192 / SR * V.hzOf(60)); return p.reduce((q, w) => q + w.at * w.amp ** 2, 0) / p.reduce((q, w) => q + w.amp ** 2, 0); }; assert(high(after) - 1 < (high(before) - 1) * .3, 'a cord in BRIGHT: ' + high(before) + ' ' + high(after));
});

test('the same whatever the block, and the old converter has its grain', async () => {
  await put(); const song = Hosts.expand(M.song), a = await engine(song), b = await engine(song); a.call('noteOn', 1, 60, 100); b.call('noteOn', 1, 60, 100); const x = a.stereo(.5, 128).l, y = b.stereo(.5, 64).l; let off = 0; for (let i = 0; i < x.length; ++i) off = Math.max(off, Math.abs(x[i] - y[i])); assert(off < 2e-3, 'blocks of 64 and of 128: ' + off);
  await face({ 'lfo.pitch': 0 }); const old = await hear(48, 60); await face({ smooth: 1 }); const now = await hear(48, 60); let d = 0; for (let i = 0; i < old.length; ++i) d = Math.max(d, Math.abs(old[i] - now[i])); assert(d > 1e-5 && d < .02, 'its grain is ' + d);
});
