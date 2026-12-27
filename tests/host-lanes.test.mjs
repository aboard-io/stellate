// A LANE ON A KNOB OF A TRACK'S INSTRUMENT, EXPORTED (ui/os/core/hosts.js automation, ui/export-page.js, ui/export-core.js): the
// file has the fade that was drawn, for each kind of instrument, and it is what live play makes.   node tests/host-lanes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { root, M, Doc, Hosts, O, clone, init, mountRack, engine } from './hosts-kit.mjs';
const require = createRequire(import.meta.url), ui = f => new URL('ui/' + f, root), text = f => readFileSync(ui(f), 'utf8'), buf = f => { const b = readFileSync(ui(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
for (const f of ['export-core.js', 'export-page.js']) new Function('window', 'globalThis', text(f))(window, window);
const X = window.S88Export, built = (process.env.S88_ENGINE_DIR ? process.cwd() + '/' + process.env.S88_ENGINE_DIR : ui('').pathname) + '/s88engine', factory = require(built + '.js'), roms = { program: readFileSync(built + '.wasm'), tables: { json: text('tables.json'), buf: buf('tables.wav') } };
// (the page's own: ui/daw-rows.js, for straight lines)
const height = (l, bar) => { const p = l.points; for (let i = 0; i + 1 < p.length; ++i) if (bar <= p[i + 1].bar) return Math.max(0, Math.min(1, p[i].val + (p[i + 1].val - p[i].val) * Math.max(0, bar - p[i].bar) / (p[i + 1].bar - p[i].bar))); return p[p.length - 1].val; };
const tools = { eval: height, place: height, params: [{ id: 'master', lo: 0, hi: 100 }], engineParam: () => -1 };
const lane = (t, key, ...points) => ({ id: 'a' + key, on: 1, target: { track: t, param: 'host:' + key }, points: points.map(([bar, val]) => ({ bar, val })) });
const render = async song => { const job = window.S88ExportPage.plan(song, { mix: true, tail: 0, format: '32f' }, tools); assert.ok(!job.error, job.error); const e = await X.openEngine(factory, roms, 48000), r = await X.render(e, job), b = await new Blob(r.files[0].parts).arrayBuffer(); return { job, x: new Float32Array(b.slice(b.byteLength - r.files[0].frames * 8)).filter((_, i) => !(i & 1)) }; };
const rms = (x, a, b) => { let s = 0; const from = Math.floor(a * 48000), to = Math.floor(b * 48000); for (let i = from; i < to; ++i) s += x[i] * x[i]; return Math.sqrt(s / (to - from)); }, db = v => 20 * Math.log10(v + 1e-9);
/** 4 bars at 120: 8 seconds, one held note on track 0 */
const base = async () => { await init(1); const s = clone(M.song); s.bpm = 120; s.mix = Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0, dither: 0 }); s.buses = []; s.sections = [{ ...s.sections[0], bars: 4, repeat: 1 }]; s.tracks[0].patterns[0].len = 64; s.tracks[0].patterns[0].notes = [M.note({ s: 0, n: 50, l: 64, v: 100 })]; Doc.load(s); };

test('the Drone Lab: VOICE 1 LEVEL drawn from full to nothing is in the file, along its curve, and as live play has it', async () => {
  await base(); const D = window.S88DroneVoices, st = D.state({ space: 0, voices: [{ level: 100, cube: 'ORGAN CUBE' }, { level: 0 }, { level: 0 }, { level: 0 }], lfos: [] }); Doc.dispatch(Hosts.mountOps(M.song, 0, 'drone', { state: st }), { label: 'D' });
  const s = { ...M.song, automation: [lane(0, 'v1.level', [0, 1], [4, 0])] }, flat = await render(M.song), { job, x } = await render(s);
  for (const at of [1, 2, 3, 4, 5, 6, 7]) { const want = 30 * Math.log10(1 - at / 8), got = db(rms(x, at - 0.1, at + 0.1) / rms(flat.x, at - 0.1, at + 0.1)); assert.ok(Math.abs(got - want) < 0.8, at + ' s: ' + got.toFixed(2) + ' dB, drawn ' + want.toFixed(2)); }
  assert.ok(db(rms(x, 7.95, 8) / rms(flat.x, 7.95, 8)) < -40, 'nothing at the end');
  assert.ok(job.auto.length > 240 && JSON.stringify(job.auto).length < 120 * job.auto.length + 12000, 'each step is only what changed: ' + job.auto.length);
  // live: the same song, told as the page tells it, 20 times a second
  let now = Hosts.automation(s, 0, 1, tools.eval).song, sent = clone(Hosts.expand(now)), live = []; const e = await engine(JSON.parse(M.songForEngine(now))); e.call('transport', { mode: 'SONG' }); e.call('play');
  for (let k = 0; k < 158; ++k) { const p = Hosts.params(now, 0).find(q => q.key === 'v1.level'); now = O.applyAll(now, Hosts.setOps(now, 0, 'v1.level', Hosts.fromNorm(p, Math.max(0, 1 - live.length / 384000))).ops); const edits = M.editsBetween(sent, Hosts.expand(now)); assert.ok(edits && edits.every(q => q[0][4] === 'drone'), 'its state alone, not the song'); if (edits.length) assert.equal(e.call('setValues', edits), true); sent = clone(Hosts.expand(now)); live.push(...e.play(0.05)); }
  for (const at of [1, 3, 5, 7]) { const d = db(rms(live, at - 0.2, at + 0.2) / rms(x, at - 0.2, at + 0.2)); console.log('# live against the file at ' + at + ' s: ' + d.toFixed(2) + ' dB'); assert.ok(Math.abs(d) < 0.5, 'live at ' + at + ' ' + d); }
});

test('a slow lane is smooth: 0.05 % of the knob\'s reach at a time, not 0.4', async () => {
  await base(); Doc.dispatch(Hosts.mountOps(M.song, 0, 'drone'), { label: 'D' }); const s = { ...M.song, sections: [{ ...M.song.sections[0], bars: 120 }], automation: [lane(0, 'level', [0, 0.2], [120, 0.8])] }, t0 = Date.now(), { auto } = Hosts.automation(s, 0, 120, tools.eval);
  const v = auto.map(a => (a[1] === 'setText' ? a[3][0][1] : JSON.parse(a[2][0][1]).level)); assert.ok(v.length > 1000 && v.length < 1400, v.length + ' steps'); assert.ok(v.every((x, i) => !i || Math.abs(x - v[i - 1]) < 0.11), 'steps'); assert.ok(Math.abs(v.at(-1) - 80) < 0.1); console.log('# ' + v.length + ' steps in ' + (Date.now() - t0) + ' ms');
});

test('STELLATE 85 and a rack: their lanes are in the file', async () => {
  await base(); Doc.dispatch(Hosts.mountOps(M.song, 0, 's85'), { label: 'S' }); let flat = await render(M.song), got = await render({ ...M.song, automation: [lane(0, '0.level', [0, 1], [4, 0])] });
  const q = [1, 7].map(a => db(rms(got.x, a - 0.5, a + 0.5) / rms(flat.x, a - 0.5, a + 0.5))); assert.ok(rms(flat.x, 0, 8) > 1e-3 && q[1] < q[0] - 8, 's85 ' + q);
  await base(); await mountRack('cabinet-15-bass', 0); const p = Hosts.params(M.song, 0).find(k => !k.why && /CUTOFF|FREQ/.test(k.label)); const a = Hosts.assignOps(M.song, 0, p.key); assert.ok(!a.error, a.error); Doc.dispatch(a.ops, { label: 'A' });
  got = await render({ ...M.song, automation: [lane(0, p.key, [0, 1], [4, 0])] }); assert.ok(got.job.auto.length > 100 && got.job.auto.every(c => c[1] === 'setValues'), 'rack ' + got.job.auto.length);
  const edge = (x, f) => { let y = 0, d = 0, s0 = 0; const o = Math.floor(f * 48000); for (let i = o; i < o + 24000; ++i) { d += (x[i] - y) ** 2; s0 += x[i] ** 2; y = x[i]; } return d / s0; }; assert.ok(edge(got.x, 0.5) > 1.5 * edge(got.x, 7), p.name + ': duller as it closes, ' + edge(got.x, 0.5) + ' ' + edge(got.x, 7));
});

test('the Drone Lab: a move kept in a song, and one a lane sets off, are in the file', async () => {
  await base(); const D = window.S88DroneVoices, voice = ratio => D.state({ root: 2, oct: 2, space: 0, voices: [{ level: 80, cube: 'BASICS', x: 0, y: 0, z: 0, ratio }, { level: 0 }, { level: 0 }, { level: 0 }] }), a = voice(4), b = voice(16);
  const hz = (x, at) => { let n = 0, first = 0, last = 0; const f = Math.floor((at - 0.15) * 48000), t = Math.floor((at + 0.15) * 48000); for (let i = f + 1; i < t; ++i) if (x[i - 1] < 0 && x[i] >= 0) { const c = i - x[i] / (x[i] - x[i - 1]); if (!n++) first = c; last = c; } return 48000 * (n - 1) / (last - first); }, near = (x, y, m) => assert.ok(Math.abs(1200 * Math.log2(x / y)) < 40, m + ': ' + x.toFixed(2) + ' Hz, not ' + y.toFixed(2)), low = 440 * Math.pow(2, (50 - 69) / 12);
  const s = D.state({ ...a, stops: { A: D.plain(a), B: D.plain(b) }, secs: 6 }); D.go(s, 'B'); s.travel.at = 0.9; Doc.dispatch(Hosts.mountOps(M.song, 0, 'drone', { state: s }), { label: 'D' }); const { x } = await render(M.song);
  near(hz(x, 0.3), low, 'it begins with its note'); near(hz(x, 3), low * Math.SQRT2, 'half way'); near(hz(x, 7), low * 2, 'there');
  await base(); Doc.dispatch(Hosts.mountOps(M.song, 0, 'drone', { state: D.state({ ...a, stops: { A: D.plain(a), B: D.plain(b) }, secs: 2 }) }), { label: 'D' }); const y = (await render({ ...M.song, automation: [lane(0, 'travel.to', [0, 0], [1.999, 0], [2, 0.5], [4, 0.5])] })).x;
  near(hz(y, 3.7), low, 'before the lane says B'); near(hz(y, 5), low * Math.SQRT2, 'half way'); near(hz(y, 7), low * 2, 'at B');
});
