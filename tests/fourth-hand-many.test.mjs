// The Fourth Hand over many machines, made by dice from one seed: what is true of all of them, whichever they are. (One machine at a
// time, by name: tests/fourth-hand.test.mjs.)
//   every step strikes once · nothing sounds after its part is gone · what is written is what was heard · the pad asked for is the pad
//   struck · the engine and the document hold the same, in whatever order things load and change · a rod's route finds its effect
//   node tests/fourth-hand-many.test.mjs          SEED=7 other dice
import test from 'node:test';
import assert from 'node:assert/strict';
import { ctx, run, F, H, M, O, E, SR, engine, level } from './fourth-kit.mjs';

const plain = x => JSON.parse(JSON.stringify(x)), SEED = +(process.env.SEED || 1);
const dice = seed => { let a = seed * 7919 + SEED * 104729; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return Object.assign(r, { of: l => l[Math.floor(r() * l.length)], to: (a, b) => a + Math.floor(r() * (b - a + 1)) }); };
const machine = (parts, more = {}) => F.read({ ...F.start('empty'), felt: 0, board: 50, level: 80, drive: { weight: 8, fly: 60, error: 0 }, parts, ...more });
const some = (r, len, much = 0.5) => { const l = Array.from({ length: len }, (_, s) => s).filter(() => r() < much); return l.length ? l : [r.to(0, len - 1)]; };
const sine = (o = {}) => M.patch({ name: 'S', filter: 0, ops: [M.op({ type: 'OSC', wave: 0, level: 80, vel: 100, env: { a: 2, d: 100, s: 100, r: 20 }, ...o })] });
/** a song: a track or more of our own, and the machine on the one after them */
const beside = (state, tracks, bpm = 120) => { let g = M.initSong(tracks.length); g.bpm = bpm; tracks.forEach((t, k) => Object.assign(g.tracks[k], t, { sends: [0, 0, 0], groove: 0, human: 0 })); g = O.applyAll(g, F.keep(state, g, O, E).ops); return g; };

test('every step strikes once, whatever the wheel, the spring and how hard', async () => {
  const e = await engine(M.initSong(1)), odd = [];
  for (let k = 0; k < 160; ++k) {
    const r = dice(k), teeth = r.of([8, 9, 12, 16, 16, 24, 32, 40]), len = r.of([4, 8, 12, 16, 16]), steps = some(r, len, r.of([0.3, 0.7, 1]));
    const p = F.part('hammer', 2, { teeth, by: 1, at: 42, len, spring: r.of([0, 20, 100, 150]), what: r.of(Object.keys(F.SOUNDS)), notes: steps.map(s => ({ s, v: r.to(30, 127) })) });
    const s = machine([p]), l = e.call('fourthHits', F.spec(s), -1, 48), turn = teeth, blows = new Map(); // (a turn of its wheel is as many sixteenths as it has teeth)
    for (let i = 0; i < l.length; i += 7) if (l[i + 6] === 4 && l[i + 1] > -1e-6) { const at = Math.abs(l[i + 1]).toFixed(3); blows.set(at, (blows.get(at) || 0) + 1); }
    const stuck = blows.size === 0 || Math.max(...[...blows.keys()].map(Number)) < 40 - turn / len * 4;
    for (let t = 0; t * turn < 44; ++t) for (const q of p.notes) { const at = t * turn + q.s * turn / len; if (at < 44 && blows.get(at.toFixed(3)) !== 1) odd.push(`${k}: teeth ${teeth} len ${len} spring ${p.spring} step ${q.s} v ${q.v} at ${at}: ${blows.get(at.toFixed(3)) || 0}${stuck ? ' (it stands)' : ''}`); }
  }
  assert.deepEqual(odd.slice(0, 12), [], odd.length + ' in all');
});

test('behind a clutch the song has the same blows, played to or begun near', async () => {
  // (with a weight that can pull them: a train that stalls is another matter. None lost, none more. Three hard hammers on small wheels hold it back for some steps as it takes hold: there they may be a step or so apart)
  const e = await engine(M.initSong(1)), odd = [];
  for (let k = 0; k < 40; ++k) {
    const r = dice(9500 + k), teeth = r.of([8, 16, 32]), len = r.of([8, 16]), hold = r.to(1, 3), parts = [F.part('clutch', 2, { teeth: 16, by: 1, at: 42, of: 4, hold, from: r.to(0, 3), out: 16 }), ...['skin', 'snare', 'hat'].slice(0, r.to(1, 3)).map((what, i) => F.part('hammer', 3 + i, { teeth, by: 2, at: 60 * i, what, len, notes: some(r, len, 0.4).map(q => ({ s: q, v: r.to(50, 127) })) }))];
    const s = F.read({ ...F.start('empty'), drive: { fly: 65, error: 0, weight: 8 }, parts }), from = 64 + r.to(0, 60), hits = (a, b) => { const l = e.call('fourthHits', F.spec(s), a, b), o = []; for (let i = 0; i < l.length; i += 7) if (l[i + 6] === 4 && l[i] >= from + 1 && l[i] < from + 31) o.push([l[i], l[i + 3], l[i + 4]]); return o; };
    const all = hits(0, from + 32), near = hits(from, from + 32); if (all.length !== near.length || all.some((x, i) => !near.some(y => y[1] === x[1] && y[2] === x[2] && Math.abs(y[0] - x[0]) < 1.5))) odd.push(`${k}: ${parts.length - 1} hammers of ${teeth}, from ${from}: ${all.length} and ${near.length}`);
  }
  assert.deepEqual(odd, []);
});

test('a step wheel comes to its place and stays: a pin that is clear of its stops plucks once a turn, however heavy the wheel', async () => {
  const e = await engine(M.initSong(1)), odd = [];
  for (let k = 0; k < 60; ++k) {
    const r = dice(9000 + k), slots = r.to(3, 8), teeth = r.of([8, 12, 16]), out = r.of([8, 16, 24, 40]), box = out, when = r(), len = 32, all = Array.from({ length: 10 }, (_, i) => ({ s: i * 3, n: 48 + 4 * i, l: 2, v: r.to(50, 120) }));
    // (a heavy disc runs a little past its stop: a twentieth of a turn at most)
    const base = ctx.S88FourthPlate.star(-when, slots), off = n => { const x = (n.s / len + base) * slots - 0.5; return Math.abs(x - Math.round(x)) / slots; }, notes = all.filter(n => off(n) > 0.05);
    const s = F.read({ ...F.start('empty'), drive: { fly: 65, error: 0, weight: 5 }, parts: [F.part('cross', 2, { teeth, by: 1, at: 42, to: 0, slots, out, when }), F.part('box', 3, { teeth: box, by: 2, at: 0, len, notes })] });
    const turn = teeth * slots * box / out, l = e.call('fourthHits', F.spec(s), turn, turn * 3 - 1e-3), by = {}; let wide = Infinity;
    for (let i = 0; i < l.length; i += 7) if (l[i + 6] === 2) (by[l[i + 4]] ||= []).push(l[i]);
    for (const [pin, at] of Object.entries(by)) for (let i = 1; i < at.length; ++i) wide = Math.min(wide, at[i] - at[i - 1]);
    const n = Object.values(by).flat().length; if (wide < turn * 0.8 || Math.abs(n - 2 * notes.length) > 1) odd.push(`${k}: ${slots} slots, ${teeth}, ${out} to ${box}: ${n} of ${2 * notes.length}, nearest ${wide.toFixed(2)} of ${turn.toFixed(1)}`);
  }
  assert.deepEqual(odd, []);
});

test('a part taken away as it sounds: nothing of it is heard a few seconds after', async () => {
  const loud = [];
  for (let k = 0; k < 72; ++k) {
    const r = dice(1000 + k), kind = ['bellows', 'bellows', 'box', 'hammer'][k % 4], out = r() < 0.4, how = r.of(['take', 'loose', 'swap']);
    const make = (id, kind, at) => F.part(kind, id, { teeth: 16, by: 1, at, len: 16, ...(out ? { voice: 0, note: 60 } : {}), notes: [0, 4, 8, 12].map(s => ({ s, l: 4, v: 110, ...(kind === 'box' ? { n: 60 + r.to(0, 7) } : {}) })) });
    const s = machine([make(2, kind, 42), ...(k % 2 ? [make(3, 'bellows', 200)] : [])]), g = beside(s, [{ patch: sine() }]), e = await engine(H.expand(g));
    e.call('play'); e.render(0.9 + r()); const before = level(e.render(0.2));
    // (gone; or set apart, where nothing turns it; or another of its kind in its place, with nothing written on it)
    const now = plain(s); now.parts = how === 'take' ? [] : how === 'loose' ? now.parts.map(({ by, at, ...p }) => ({ ...p, x: 200, y: 60 + 20 * p.id })) : now.parts.map(p => ({ ...p, id: p.id + 10, notes: [] })); g.tracks[1].host.state = F.read(now); g.tracks[1].patterns[0].notes = [];
    const x = H.expand(g); e.call('setValues', [[['tracks', 1, 'inserts', 0, 'fourth'], x.tracks[1].inserts[0].fourth]]);
    e.render(5); const after = level(e.render(0.5)); if (!(before > -60 && after < -60)) loud.push(`${k} ${kind} ${how}${out ? ' on a track' : ''}: ${before.toFixed(0)} dB, then ${after.toFixed(0)}`);
  }
  assert.deepEqual(loud, []);
});

test('a hammer strikes the pad of the kit that it is given, of any kit', async () => {
  const odd = [];
  for (let k = 0; k < 16; ++k) {
    const r = dice(2000 + k), pads = r.to(4, 16), want = r.to(0, pads - 1), kit = Array.from({ length: pads }, (_, i) => ({ ...sine({ fixed: 1, hz: 200 + 100 * i, keytrack: 0 }), note: 36 + i }));
    const s = machine([F.part('hammer', 2, { teeth: 16, by: 1, at: 42, len: 16, voice: 0, note: 36 + want, notes: [{ s: 2, v: 120 }, { s: 6, v: 90 }] })]), e = await engine(H.expand(beside(s, [{ mode: 3, kit }])));
    e.call('play'); const { L } = e.render(2), at = hz => { let a = 0, b = 0; for (let i = 0; i < L.length; ++i) { a += L[i] * Math.cos(2 * Math.PI * hz * i / SR); b += L[i] * Math.sin(2 * Math.PI * hz * i / SR); } return Math.hypot(a, b); };
    const loud = kit.map((_, i) => at(200 + 100 * i)), got = loud.indexOf(Math.max(...loud)); if (got !== want || loud[got] < 1) odd.push(`${k}: of ${pads} pads ${got}, not ${want}`);
  }
  assert.deepEqual(odd, []);
});

// ---- the commands' file, with the little of the app that writing notes needs
ctx.S88Doc = { listeners: [], dispatch(ops) { M.song = O.applyAll(M.song, ops); for (const f of ctx.S88Doc.listeners) f(); } };
ctx.S88Host = { say() {} }; const does = {};
ctx.S88App = { INIT: { kit: () => Array.from({ length: 8 }, (_, k) => M.patch({ name: 'P' + k })) }, maxTracks: () => 64, selectTrack() {}, labCommands: (_id, _o, l) => l.forEach(d => { does[d.id] = d; }) };
run('os/music/tuning-line.js'); run('os/doc/lock.js'); run('os/app/lab-fourth.js');

/** how loud each key is, a tenth of a second at a time */
const keys = ({ L }) => { const W = 4800, out = []; for (let f = 0; (f + 1) * W <= L.length; ++f) out.push(Array.from({ length: 54 }, (_, k) => { const w = 2 * Math.PI * 440 * 2 ** ((33 + k - 69) / 12) / SR, c = 2 * Math.cos(w); let a = 0, b = 0; for (let i = f * W; i < (f + 1) * W; ++i) { const x = L[i] + c * a - b; b = a; a = x; } return Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) / W; })); return out; };
const alike = (a, b) => { let ab = 0, aa = 0, bb = 0; a.forEach((l, f) => l.forEach((v, k) => { ab += v * b[f][k]; aa += v * v; bb += b[f][k] ** 2; })); return [ab / Math.sqrt(aa * bb), 10 * Math.log10(bb / aa)]; };
test('what is written as notes is what an instrument is told: as many, as long, as loud, on the same keys', async () => {
  const kit = Array.from({ length: 8 }, (_, i) => ({ ...sine({ fixed: 1, hz: 110 * 2 ** (i * 5 / 12), keytrack: 0, env: { a: 2, d: 300, s: 0, r: 20 } }), note: 36 + i })), odd = [];
  for (let k = 0; k < 24; ++k) {
    const r = dice(3000 + k), kind = ['box', 'bellows', 'hammer'][k % 3], teeth = r.of([8, 16, 32]), len = r.of([8, 16]), between = r.of(['', '', 'clutch', 'oval', 'cross']);
    const parts = between ? [F.part(between, 2, { teeth: 16, by: 1, at: 42 })] : [], whats = ['skin', 'snare', 'hat'].slice(0, r.to(1, 3));
    const add = more => parts.push(F.part(kind, parts.length + 2, { teeth, by: between ? 2 : 1, at: 60 * parts.length, len, notes: some(r, len, 0.35).map(s => ({ s, l: r.of([1, 2, 3, 4.5]), v: r.to(50, 127), ...(kind === 'box' ? { n: 48 + r.to(0, 30) } : {}) })), ...more }));
    if (kind === 'hammer') whats.forEach((what, i) => add({ what, note: 36 + i })); else add({ low: 48 });
    const s = machine(parts, { lock: r.of(['OFF', 'SCALE', 'CHORD']) }), track = kind === 'hammer' ? { mode: 3, kit } : { patch: sine() };
    // (written: what the command writes on a track of its own)
    const told = plain(s); for (const p of told.parts) if (p.notes) p.voice = 0; const mine = beside(F.read(told), [track]), e = await engine(H.expand(mine));
    M.song = M.initSong(1); M.song.bpm = 120; M.song.labs = { fourth: s }; M.call = async (...a) => e.call(...a); const n = M.song.tracks.length;
    let notes; try { await does['fourth.print'].run({}, {}); notes = M.song.tracks[n].patterns[0]; } catch (x) { notes = { len: 128, notes: [], why: String(x) }; }
    const g = M.initSong(1); g.bpm = 120; Object.assign(g.tracks[0], track, { sends: [0, 0, 0], groove: 0, human: 0, patterns: [notes] }); const q = await engine(g);
    // (heard: on a track beside it, the second time round, as the pattern goes on: a step wheel may start in the middle of its swing)
    const round = notes.len / 8, [heard, wrote] = [e, q].map(x => { x.call('play'); x.render(round); return keys(x.render(Math.min(8, round))); }), [same, by] = alike(heard, wrote);
    if (Math.max(...heard.flat(), ...wrote.flat()) < 1e-4) continue; // (neither has anything there)
    // (a sine struck again meets itself in another phase, for a tenth of a second: so not quite all of it)
    if (!(same > 0.93 && Math.abs(by) < 1)) odd.push(`${k} ${kind}, ${teeth} teeth${between && ' behind a ' + between}, ${s.lock}: alike ${same.toFixed(3)}, ${by.toFixed(1)} dB, ${notes.notes.length} notes`);
  }
  assert.deepEqual(odd, []);
});

const note = r => M.note({ s: r.to(0, 60), n: r.to(40, 90), l: r.of([1, 2, 3]), v: r.to(20, 127), p: r.to(1, 100) }), Store = ctx.S88LabStore, bare = l => plain(l).map(({ s, n, l, v }) => [s, n, l, v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const hosted = (r, count) => { M.song = beside(F.start(r.of(['tune', 'lullaby', 'beat'])), [{}]); M.song.tracks[1].patterns[0] = { ...M.song.tracks[1].patterns[0], len: r.of([16, 32, 64]), notes: Array.from({ length: count }, () => note(r)) }; };
const box = () => F.boxOf(Store.state('fourth', 1)), act = (name, args = {}) => { const r = Store.ops('fourth', name, args, 1); if (r.no) return r.no; M.song = O.applyAll(M.song, r.ops); return ''; };
test('a turn that is given whole is what is there after, however full the pattern was; an edit keeps what had no room', () => {
  for (let k = 0; k < 120; ++k) {
    const r = dice(4000 + k); hosted(r, r.of([0, 3, 40, 128, 140, 200])); const came = plain(box().came);
    for (let i = 0; i < 6; ++i) {
      const was = plain(M.song.tracks[1].patterns[0].notes), what = r.of(['bare', 'back', 'notes', 'felt', 'use', 'back']);
      if (what === 'bare' && !act('bare')) assert.equal(box().notes.length, 0, k + ': cleared');
      if (what === 'back' && !act('back')) { assert.deepEqual(bare(box().notes), bare(came), k + ': as it came'); assert(!F.changed(box())); }
      if (what === 'notes') { const l = [...new Map(Array.from({ length: r.to(0, 20) }, () => { const n = note(r); return [n.s % 16 + ' ' + n.n, { s: n.s % 16, n: n.n, l: 5, v: 1 + i }]; })).values()]; if (!act('notes', { part: box().id, value: l, len: 16 })) assert.deepEqual(bare(box().notes), bare(l), k + ': the notes that were given'); }
      if (what === 'felt') { act('set', { control: 'felt', value: r.to(0, 100) }); assert.deepEqual(plain(M.song.tracks[1].patterns[0].notes), was, k + ': another setting writes none'); }
      if (what === 'use') { const id = r.of(['tune', 'lullaby']); act('use', { value: id }); came.splice(0, 999, ...plain(F.boxOf(F.start(id)).notes)); assert.deepEqual(bare(box().notes), bare(came), k + ': the machine that was asked for'); assert(!F.changed(box())); }
    }
  }
});

test('put on a track it is the machine that was asked for, with its tune, or the track\'s; and it says Edited of neither', () => {
  for (let k = 0; k < 80; ++k) {
    const r = dice(5000 + k), id = r.of(F.START.map(p => p.id)), s = plain(F.start(id)), t = r.to(0, 2), own = r() < 0.5; let g = M.initSong(3);
    for (const p of s.parts) if (F.writes(p) && r() < 0.4) p.voice = r.to(0, 2);
    g.tracks[t].patterns[0] = { ...g.tracks[t].patterns[0], notes: own ? Array.from({ length: 5 }, (_, i) => M.note({ s: i, n: 60 + i })) : [] };
    g = O.applyAll(g, H.mountOps(g, t, 'fourth', { state: F.read(s) })); M.song = g; const is = Store.state('fourth', t), b = F.boxOf(is), b0 = F.boxOf(F.start(id));
    assert.deepEqual(plain(is.parts.map(p => p.kind)), s.parts.map(p => p.kind), id); assert(is.parts.every(p => p.voice !== t), 'none plays itself');
    is.parts.forEach((p, i) => { if (s.parts[i].voice != null && s.parts[i].voice !== t) assert.equal(p.voice, s.parts[i].voice, 'the others play what they did'); });
    if (!b) continue; assert(!F.changed(b), id + ': not Edited');
    assert.deepEqual(bare(b.notes), own ? bare(g.tracks[t].patterns[0].notes) : bare(b0.notes)); if (!own) assert.equal(b.len, b0.len);
    // (and another over it is the other, not the first one's tune)
    M.song = O.applyAll(g, H.mountOps(g, t, 'fourth', { state: F.start('tune') })); assert.deepEqual(bare(F.boxOf(Store.state('fourth', t)).notes), bare(F.boxOf(F.start('tune')).notes));
  }
});

test('a route to an effect of the track finds that effect, wherever it stands among empty places', () => {
  const kinds = ['FILTERLAB', 'MODLAB', 'DELAYLAB', 'FREQLAB'].filter(type => M.insert({ type }).type === type);
  for (let k = 0; k < 120; ++k) {
    const r = dice(6000 + k), g = beside(F.start('fourth'), [{}]), tr = g.tracks[1], l = Array.from({ length: r.to(1, 9) }, (_, i) => M.insert(r() < 0.4 ? { type: 'OFF' } : { type: r.of(kinds), mix: 10 + i }));
    tr.inserts = l; const at = r.to(1, l.length), amt = 10 + k % 50; tr.patch = M.patch({ mod: [{ src: 30, dst: r.of([`INSERT ${at} P1`, `INSERT ${at} MIX`, 'CUTOFF', 'RACK 2']), amt }] }); const dst = tr.patch.mod[0].dst;
    const x = H.expand(g).tracks[1], to = (x.patch.mod || []).filter(m => m.amt === amt), on = l.filter(q => q.type !== 'OFF'), want = l[at - 1]; assert.deepEqual(plain(x.inserts.slice(1).map(q => q.type)), plain(on.map(q => q.type)), 'all of its effects, in their order');
    if (!/^INSERT/.test(dst) || !want || want.type === 'OFF') { assert.equal(to.length, 0, dst + ' goes nowhere'); continue; }
    const m = /^INSERT (\d+) (.*)/.exec(to[0].dst); assert.equal(x.inserts[m[1] - 1].mix, want.mix, dst); assert.equal(m[2], dst.slice(9));
  }
});

test('the rod is heard in the effect it is on, the first or the ninth', async () => {
  const g = beside(F.start('breath'), [{}]), rows = async (at, amt, lab = false) => {
    const x = plain(g), tr = x.tracks[1]; tr.inserts = Array.from({ length: 9 }, (_, i) => M.insert({ type: 'FILTERLAB', mix: i === at ? 50 : 0, p: [30, 50, 0, 0] })); tr.patch = M.patch({ mod: [{ src: 30, dst: `INSERT ${at + 1} MIX`, amt }] });
    if (lab) tr.inserts[at] = M.insert({ type: 'FUZZLAB', mix: 50 });
    const e = await engine(H.expand(x)); e.call('play'); return e.render(6).L;
  };
  for (const [at, lab] of [[0], [1], [2], [3], [5], [8], [8, true]]) {
    const off = await rows(at, 0, lab), on = await rows(at, 100, lab);
    let d = 0, all = 0;
    for (let i = 0; i < off.length; ++i) { d += (on[i] - off[i]) ** 2; all += off[i] ** 2; }
    assert(d > 1e-3 * all && all > 0, `${lab ? 'Fuzzlab' : 'Filter'} in slot ${at + 1}: ${10 * Math.log10(d / all)} dB`);
  }
});

test('the engine and the document hold the same, whatever loads in whatever order while whatever is changed', async () => {
  const loads = []; let sounds = null;
  ctx.S88Audition = { furnish: () => new Promise((ok, no) => loads.push([ok, no])), takes: async () => {} }; ctx.S88Faults = { error() {} };
  ctx.AudioContext = class {}; ctx.S88Web = { engine: async () => { const gain = { gain: { value: 1, setTargetAtTime() {} }, connect() {}, disconnect() {} }; sounds = { song: null }; return { context: { currentTime: 0, destination: null, createGain: () => gain }, node: { connect() {} }, dispose() {},
    call: async (cmd, a) => { if (cmd === 'setSong') sounds.song = JSON.parse(a); if (cmd === 'setValues') for (const [path, v] of plain(a)) { let o = sounds.song; for (const q of path.slice(0, -1)) o = o[q]; o[path.at(-1)] = v; } return true; } }; } };
  run('os/core/fourth-player.js'); const P = ctx.S88FourthPlayer, wait = ms => new Promise(f => setTimeout(f, ms)), let_ = async (r, all) => { while (loads.length && (all || r() < 0.5)) { const [ok, no] = loads.splice(Math.floor(r() * loads.length), 1)[0]; ctx.S88FourthPlayer.run && r() < 0.15 ? no(new Error('x')) : ok(); await wait(0); } };
  for (let k = 0; k < 12; ++k) {
    const r = dice(7000 + k), tell = () => ctx.S88Doc.listeners.forEach(f => f()), does_ = (name, args) => { const q = Store.ops('fourth', name, args); if (!q.no) ctx.S88Doc.dispatch(q.ops); };
    M.song = M.initSong(4); M.song.labs = { fourth: F.start('beat') }; if (r() < 0.5) does_('plays', { part: Store.state('fourth').parts.find(p => p.kind === 'hammer').id, track: 1 });
    const start = P.start(); for (let i = 0; i < 14; ++i) {
      const parts = Store.state('fourth').parts, w = parts.filter(F.writes), p = r.of(w), what = r.to(0, 6);
      if (what === 0) does_('plays', { part: p.id, track: r.to(0, 3) }); else if (what === 1) does_('plays', { part: p.id }); else if (what === 2) does_('set', { control: 'board', value: r.to(0, 100) });
      else if (what === 3) { const h = w.find(q => q.kind === 'hammer'); if (h) does_('step', { part: h.id, step: r.to(0, 15), v: r.to(0, 127) }); } else if (what === 4) { M.song = O.applyAll(M.song, [O.set(['bpm'], r.to(60, 180))]); tell(); }
      else if (what === 5) { M.song = O.applyAll(M.song, [O.set(['tracks', r.to(0, 3), 'patch', 'cut'], r.to(20, 127))]); tell(); } else does_('set', { control: 'drive.weight', value: 1 + r() * 4 });
      if (r() < 0.8) await wait(35); if (i < 2) await let_(r, true); else if (r() < 0.3) await let_(r, false);
    }
    for (let i = 0; i < 6; ++i) { await let_(r, true); await wait(35); } await start; await wait(40); await let_(r, true); await wait(40);
    const want = plain(F.song(Store.state('fourth'))); want.bpm = M.song.bpm; assert(P.run, 'it runs'); assert.equal(P.run.at, F.seat(Store.state('fourth')));
    for (const [t, tr] of want.tracks.entries()) { const got = sounds.song.tracks[t]; assert.deepEqual(plain(got.inserts.map(q => q.fourth || 0)), plain(tr.inserts.map(q => q.fourth || 0)), k + ': the machine'); assert.deepEqual(got.patch, tr.patch, k + ': the instrument on ' + t); } assert.equal(sounds.song.bpm, want.bpm, k + ': the tempo');
    P.stop();
  }
});
