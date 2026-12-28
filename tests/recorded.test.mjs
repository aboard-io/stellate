// Notes that are recorded are in the engine first, and come late (ui/bridge.js). Whatever is done to the song meanwhile, each
// comes to the pattern it was played into, or nowhere if that is gone; and never into another document. An engine that is
// written here plays, the clock is turned by hand, and a reply is held back for as long as the walk likes.
//   node tests/recorded.test.mjs
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = new URL('../ui/', import.meta.url);
const all = JSON.parse(readFileSync(new URL('os/packages.json', ui), 'utf8')).packages;
const files = n => { const p = all.find(q => q.name === n); return p.files.map(f => p.dir === '..' ? f : `os/${p.dir}/${f}`); };

// ---- a clock that is turned by hand
let time = 1000, timers = [], serial = 0;
const later = (f, ms = 0) => { timers.push({ at: time + ms, id: ++serial, f }); return serial; };
const never = id => { timers = timers.filter(t => t.id !== id); };
const settle = async () => { for (let i = 0; i < 40; ++i) await null; };
async function turn(ms) {
  const end = time + ms;
  for (;;) {
    await settle();
    const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
    if (!next) break;
    time = Math.max(time, next.at); never(next.id); next.f();
  }
  time = end;
  await settle();
}

// ---- an engine: it has a song (PLAYING: of which document), which is written in as src/stellate88/Studio.cpp does, and it is asked for it
const copy = x => JSON.parse(JSON.stringify(x));
let engine = null, playing = 0, held = [], holding = false;
const put = (song, path, value) => {
  let o = song;
  for (const k of path.slice(0, -1)) o = o[k];
  if (value === undefined) delete o[path.at(-1)]; else o[path.at(-1)] = copy(value);
};
const CALLS = {
  settings: () => ({ songVersion: 4, mode: 'PATTERN', rec: false, metro: false, quant: 100, sampleRate: 48000 }),
  setSong: text => { engine = JSON.parse(text); playing = ctx.S88Doc?.standing().song; return true; },
  replaceSong: text => { engine = JSON.parse(text); return true; },
  setValues: edits => { for (const [path, v] of edits) put(engine, path, v); return true; },
  editSong: edits => { for (const [path, v] of edits) put(engine, path, v); return true; },
  getSong: () => JSON.stringify(engine),
};
const call = (cmd, ...args) => {
  const got = CALLS[cmd]?.(...args.map(a => typeof a === 'object' && a ? copy(a) : a)) ?? null;
  if (cmd !== 'getSong' || !holding) return Promise.resolve(got);
  return new Promise(done => { held.push(() => done(got)); });
};
const ctx = { console, setTimeout: later, clearTimeout: never, setInterval: () => 0, clearInterval() {}, queueMicrotask, performance: { now: () => time }, TextEncoder, TextDecoder, atob, btoa,
  fetch: async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' }) };
ctx.window = ctx.globalThis = ctx;
ctx.S88Web = { call, addEventListener() {}, start: () => true, context: () => null, enableMidi: async () => false };
vm.createContext(Object.assign(ctx, { S88L10n }));
for (const f of [...files('engine').filter(f => f !== 'web-backend.js'), 'os/host/host.js', ...files('music'), ...files('doc')]) {
  vm.runInContext(readFileSync(new URL(f, ui), 'utf8'), ctx, { filename: f });
}
const { S88: M, S88Doc: Doc, S88Ops: O, S88Edits: E } = ctx;
// (as ui/os/app/shell.js does)
Object.assign(M, { standing: Doc.standing, follow: O.follow, whos: Doc.whos, onEngineSong: (song, label) => Doc.engineSong(song, label) });
await Promise.race([M.ready.catch(() => {}), turn(500)]);

let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
/** a small song. Each pattern has a name that no other ever has, by which this test knows it. The bridge does not go by it */
let names = 0;
const nameAll = song => { for (const t of song.tracks) for (const p of t.patterns) p.name = 'P' + ++names; return song; };
const small = name => {
  M.newSong();
  let s = O.clone(M.song);
  while (s.tracks.length > 3) s = O.applyAll(s, E.removeTrack(s, s.tracks.length - 1));
  s.name = name; s.tracks.forEach(t => { t.mode = 0; t.name = 'KEYS'; });
  for (const t of s.tracks) { while (t.patterns.length < 3) t.patterns.push(O.clone(t.patterns[0])); t.patterns.forEach(p => { p.notes = []; }); }
  return nameAll(s);
};
const open = song => Doc.dispatch([O.set([], song)], { label: 'OPEN' });
let struck = 0;
/** a note, by its key and how hard: no two that are played have both alike */
const idOf = n => n.n + '/' + n.v;
/** a note is played: the engine has it at once, and the song not yet */
const strike = (t, p) => {
  const pattern = engine.tracks[t].patterns[p], note = { s: struck % 16, n: 30 + struck % 80, l: 1, v: 1 + Math.floor(struck++ / 80) % 120, p: 100, c: 0, r: 1, o: 0 };
  (pattern.notes ||= []).push(note);
  return { o: idOf(note), name: pattern.name };
};
const where = (song, o) => song.tracks.flatMap(t => t.patterns.filter(p => (p.notes || []).some(n => idOf(n) === o)).map(p => p.name));
const has = (song, name) => song.tracks.some(t => t.patterns.some(p => p.name === name));
const begin = async () => { holding = false; held.splice(0).forEach(f => f()); await turn(500); Doc.load(small('A')); M.transport.rec = true; await turn(200); holding = true; };
const answer = async () => { holding = false; while (held.length) { held.splice(0).forEach(f => f()); await settle(); } await turn(400); };
const both = (o, name) => where(M.song, o).join() === name && where(engine, o).join() === name;

for (const [what, change] of [
  ['its track is renamed', () => Doc.dispatch([O.set(['tracks', 1, 'name'], 'OTHER')], {})],
  ['its track is moved and changed, among others of its name', () => { Doc.dispatch(E.moveTrack(M.song, 1, 0), {}); Doc.dispatch([O.set(['tracks', 0, 'level'], 0.2)], {}); }],
  ['a track before it is taken away', () => Doc.dispatch(E.removeTrack(M.song, 0), {})],
  ['a pattern before its own is taken away', () => Doc.dispatch(E.deletePattern(M.song, 1, 0), {})],
  ['its track is taken away and put back', () => { Doc.dispatch(E.removeTrack(M.song, 1), {}); Doc.undo(); }],
]) {
  await begin();
  const note = strike(1, 1), reading = M.recorded();
  change();
  await answer(); await reading;
  check(both(note.o, note.name), `a note comes to where it was played, though ${what}`);
}
for (const [what, change] of [
  ['its track', () => Doc.dispatch(E.removeTrack(M.song, 1), {})],
  ['its pattern', () => Doc.dispatch(E.deletePattern(M.song, 1, 1), {})],
  ['the document', () => { const s = O.clone(M.song); s.name = 'B'; open(s); }],
]) {
  await begin();
  const note = strike(1, 1), reading = M.recorded();
  change();
  await answer(); await reading;
  strike(0, 0); await M.recorded(); await turn(400);
  check(!where(M.song, note.o).length && !where(engine, note.o).length, `with ${what} gone it comes nowhere, here or in the engine`);
}
{
  await begin();
  const reading = M.recorded();
  M.transport.rec = false; await turn(1000);
  check(M.unheard(), 'a room that closes waits for a reply that is out, however late');
  await answer(); await reading;
  await turn(1000);
  check(!M.unheard(), 'and for no longer');
}

// ---- a great many commands in no order, with replies that come whenever they like
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
/** UNDOES: with undo and redo among them, which take notes away too */
async function walk(seed, steps, undoes) {
  const r = random(seed), n = k => Math.floor(r() * k), done = [];
  await begin();
  let notes = [], room = false;
  const fail = why => { console.error(`FAIL seed ${seed}: ${why}\n  ${done.slice(-16).join(' > ')}`); ++failures; return false; };
  const track = () => n(M.song.tracks.length), edit = ops => Doc.dispatch(ops, { label: 'EDIT' });
  const isRack = t => t.name === 'RACK', racked = () => M.song.tracks.some(isRack);
  const fresh = () => { const s = O.clone(M.song), ops = E.addTrack(s), at = s.tracks.length; edit(ops); return at; };
  const calm = () => !held.length;
  const does = {
    strike: () => { if (!calm() || !engine.tracks.length) return; const t = n(engine.tracks.length); if (engine.tracks[t].patterns.length) notes.push({ ...strike(t, n(engine.tracks[t].patterns.length)), of: playing }); },
    read: () => { void M.recorded(); },
    reply: async () => { held.shift()?.(); await settle(); },
    wait: () => turn(n(120)),
    level: () => edit([O.set(['tracks', track(), 'level'], n(1000) / 1000)]),
    rename: () => edit([O.set(['tracks', track(), 'name'], ['KEYS', 'BASS'][n(2)])]),
    move: () => edit(E.moveTrack(M.song, track(), track())),
    remove: () => { if (M.song.tracks.length > 2) edit(E.removeTrack(M.song, track())); },
    add: () => { if (M.song.tracks.length > 6) return; const at = fresh(); edit([O.set(['tracks', at, 'name'], 'KEYS'), ...M.song.tracks[at].patterns.map((_, p) => O.set(['tracks', at, 'patterns', p, 'name'], 'P' + ++names))]); },
    removePattern: () => { const t = track(), l = M.song.tracks[t].patterns; if (l.length > 1) edit(E.deletePattern(M.song, t, n(l.length))); },
    addPattern: () => { const t = track(), l = M.song.tracks[t].patterns; if (l.length < 6) edit([O.insert(['tracks', t, 'patterns'], l.length, { ...O.clone(l[0]), notes: [], name: 'P' + ++names })]); },
    draw: () => { const t = track(), p = n(M.song.tracks[t].patterns.length); edit([O.insert(['tracks', t, 'patterns', p, 'notes'], 0, { s: 0, n: 20, l: 1, v: 127, p: 100, c: 0, r: 1, o: 0 })]); },
    ...(undoes ? { undo: () => { Doc.undo(); }, redo: () => { Doc.redo(); } } : {}),
    open: () => { if (r() < 0.6) return; const s = O.clone(M.song); s.name = 'SONG ' + n(99); room = false; open(s); },
    look: () => { if (!room) { Doc.look('RACK', () => { const at = fresh(); edit([O.set(['tracks', at, 'name'], 'RACK'), O.set(['tracks', at, 'patterns', 0, 'name'], 'P' + ++names)]); }, racked); room = true; } },
    close: async () => { if (!room) return; const mine = Doc.room(); room = false; if (M.unheard()) void M.recorded().then(() => { Doc.lookDone(mine); }); else Doc.lookDone(mine); },
  };
  const list = Object.keys(does);
  for (let i = 0; i < steps; ++i) {
    const name = r() < 0.35 ? ['strike', 'read', 'reply', 'wait'][n(4)] : list[n(list.length)];
    done.push(name);
    try { await does[name](); await settle(); } catch (e) { return fail(name + ' threw ' + e.stack); }
    notes = notes.filter(q => q.of === Doc.standing().song || !where(M.song, q.o).length);
  }
  await answer(); await M.recorded(); await turn(400);
  const at = Doc.standing().song;
  for (const { o, name, of } of notes) {
    const here = where(M.song, o), there = where(engine, o);
    if (of !== at) { if (here.length || there.length) return fail(`a note of another document is in ${here} and ${there}`); continue; }
    if (here.length > 1 || here.length && here[0] !== name) return fail(`a note played into ${name} is in ${here}`);
    if (here.join() !== there.join()) return fail(`a note is in ${here || 'nothing'} here and in ${there || 'nothing'} in the engine`);
  }
  const lost = notes.filter(q => q.of === at && has(M.song, q.name) && !where(M.song, q.o).length);
  if (lost.length && !undoes) return fail(`a note played into ${lost[0].name}, which is there, is nowhere`);
  return notes.length;
}
{
  const seeds = Number(process.env.SEEDS || 40), first = Number(process.env.SEED || 1);
  let good = 0, notes = 0;
  for (let i = 0; i < seeds; ++i) {
    const got = await walk(first + i, 80, i % 2 === 1);
    if (got !== false) { ++good; notes += got; } else if (failures > 5) break;
  }
  check(good === seeds, `${good} of ${seeds} walks of 80 commands, ${notes} notes`);
}
if (failures) { console.error(`${failures} failed`); process.exit(1); }
process.exit(0);
