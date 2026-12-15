// CHORDS' composer tools (ui/os/app/chords.js, ui/os/music/theory.js): a chord's own voicing, its root doubled below
// and a pedal held under it reach the notes (the screen's voice leading and the engine's PROGRESSION mangle), the
// sequence turned and moved (reverse, rotate, double and half time, a fifth, the relative, the parallel), the sets
// kept across songs and back, LOOP's clock, and an old song loading as it was. The core alone, as tests/core.test.mjs
// loads it, and the engine (ui/s88engine.wasm).
//   node tests/chord-tools.test.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = join(root, 'ui');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- the core, as ui/os/packages.json lays it out (no toolkit, no screen), an engine that answers every call
const PK = JSON.parse(readFileSync(join(ui, 'os', 'packages.json'), 'utf8')).packages, pk = n => PK.find(p => p.name === n);
const files = n => pk(n).files.map(f => pk(n).dir === '..' ? f : 'os/' + pk(n).dir + '/' + f);
const CORE = files('engine').filter(f => f !== 'web-backend.js').concat(['os/host/host.js'], files('music'), files('doc'), files('core'), files('app'));
const listeners = {};
const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, Promise, performance, TextEncoder, TextDecoder, atob, btoa, Uint8Array };
ctx.window = ctx; ctx.globalThis = ctx; ctx.S88BootMode = 'off';
ctx.__JUCE__ = { backend: { addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); }, emitEvent: (n, d) => {
  if (n !== '__juce__invoke') return;
  const result = d.params[0] === 'status' ? JSON.stringify({ transport: { playing: false } }) : d.params[0] === 'listPresets' ? '[]' : true;
  Promise.resolve().then(() => (listeners.__juce__complete || []).forEach(f => f({ promiseId: d.resultId, result })));
} } };
vm.createContext(ctx);
for (const f of CORE) vm.runInContext(readFileSync(join(ui, f), 'utf8'), ctx, { filename: f });
const { S88: M, S88C: C, S88Doc: Doc, S88App: A, S88Chords: H, S88L: L, S88Host: Host, S88Schema: S } = ctx;
M.newSong(); Doc.load(M.song);
// the user's library here: the local stand-in (localStorage's), not the engine's
L.api = async (cmd, ...args) => (L.local[cmd] ? L.local[cmd](...args) : null);
const s0 = () => M.song;
const C_MAJ = { key: 0, scale: 'MAJOR' };

// ---- the voicing reaches the notes (the screen's)
{
  const ch = { deg: 'I', q: 'MAJ', beats: 4 };
  const auto = H.spell(ch, C_MAJ, 60);
  check(same(H.spell(Object.assign({}, ch, { voicing: [-5, 0, 4, 7] }), C_MAJ, 60), [55, 60, 64, 67]), 'a voicing: its notes from the root at C4 (G3 C4 E4 G4)');
  check(same(H.spell(Object.assign({}, ch, { voicing: [-5, 0, 4, 7] }), { key: 2, scale: 'MAJOR' }, 60), [57, 62, 66, 69]), 'in D the same voicing moves with the root');
  const ab = H.spell(Object.assign({}, ch, { addBass: 1 }), C_MAJ, 60);
  check(ab.length === auto.length + 1 && ab[0] % 12 === 0 && ab[0] < Math.min(...auto), 'ADD BASS: the root below the chord (' + ab.join(' ') + ')');
  const seq = [{ deg: 'I', q: 'MAJ', beats: 4, pedal: { note: 'C', span: 2 } }, { deg: 'IV', q: 'MAJ', beats: 4 }, { deg: 'V', q: 'MAJ', beats: 4 }];
  const v = H.voiced(seq, C_MAJ);
  check(v[0].pedal != null && v[1].pedal != null && v[2].pedal == null, 'a pedal of span 2 sounds under two chords, not the third');
  check(v[1].pedal % 12 === 0 && v[1].notes[0] === v[1].pedal && v[1].pedal < Math.min(...v[1].tones), 'the pedal is the lowest note, its pitch class C');
  check(v[1].pedalFrom === 0 && v[0].pedal === v[1].pedal, 'the pedal held: the same note, begun on the first chord');
  check(same(H.voiceLead(seq, C_MAJ), v.map(x => x.notes)), 'voiceLead is voiced\'s notes');
  check(!v[0].mine && H.voiced([Object.assign({}, ch, { voicing: [0, 4, 7] })], C_MAJ)[0].mine, 'AUTO and MINE: a voicing of its own is mine');
  // notes dragged: an inversion when they are one, else a voicing
  const inv1 = H.voicingOf(ch, [64, 67, 72], C_MAJ), open = H.voicingOf(ch, [48, 64, 67, 72], C_MAJ);
  check(inv1.inv === 1 && inv1.voicing === null, 'E G C dragged: the first inversion');
  check(same(open.voicing, [-12, 4, 7, 12]), 'C E G C spread: kept as a voicing (' + JSON.stringify(open.voicing) + ')');
}

// ---- the engine's PROGRESSION mangle plays them
{
  const require = createRequire(import.meta.url);
  const m = await require(join(ui, 's88engine.js'))({ wasmBinary: readFileSync(join(ui, 's88engine.wasm')), print() {}, printErr() {} });
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, p = m._malloc(n); m.stringToUTF8(x, p, n); return p; };
  m._s88_init(48000, 128);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m._s88_call(a, b); m._free(a); m._free(b); const t = r ? m.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
  const t = s0().tracks.findIndex(tr => tr.mode === 0);
  const play = chords => {
    const s = JSON.parse(JSON.stringify(s0())); s.key = 0; s.scale = 'MAJOR';
    s.progs = [{ id: 'p1', name: 'A', chords }]; s.scenes.forEach(sc => { sc.prog = 'p1'; });
    s.tracks[t].patterns[0].notes = []; s.tracks[t].patterns[0].len = 16;
    s.tracks[t].patterns[0].mangles = [{ type: 'PROGRESSION', on: 1, p: { text: 'SONG', bars: 1, style: 0, low: 48, spread: 0, vel: 90 } }];
    call('setSong', JSON.stringify(s));
    const out = call('render', t, 0, 2) || [];
    return [0, 16].map(at => out.filter(x => Math.abs(x.s - at) < 0.01).map(x => x.n).sort((a, b) => a - b));
  };
  check(t >= 0, 'a poly track to play the chords on');
  const [plain] = play([{ deg: 'I', q: 'MAJ', beats: 4 }, { deg: 'IV', q: 'MAJ', beats: 4 }]);
  check(same(plain, [48, 52, 55]), 'the engine: I in close position (' + plain.join(' ') + ')');
  const [mine] = play([{ deg: 'I', q: 'MAJ', beats: 4, voicing: [-5, 4, 12] }, { deg: 'IV', q: 'MAJ', beats: 4 }]);
  check(same(mine, [43, 52, 60]), 'the engine plays the voicing (' + mine.join(' ') + ')');
  const [ab] = play([{ deg: 'I', q: 'MAJ', beats: 4, addBass: 1 }, { deg: 'IV', q: 'MAJ', beats: 4 }]);
  check(same(ab, [36, 48, 52, 55]), 'the engine doubles the root below (' + ab.join(' ') + ')');
  const [p0, p1] = play([{ deg: 'I', q: 'MAJ', beats: 4, pedal: { note: 'G', span: 2 } }, { deg: 'IV', q: 'MAJ', beats: 4 }]);
  check(p0.length === 4 && p0[0] % 12 === 7 && p1.length === 4 && p1[0] % 12 === 7, 'the engine holds the pedal under both chords (' + p0.join(' ') + ' / ' + p1.join(' ') + ')');
  const [, q1] = play([{ deg: 'I', q: 'MAJ', beats: 4, pedal: { note: 'G', span: 1 } }, { deg: 'IV', q: 'MAJ', beats: 4 }]);
  check(q1.length === 3, 'a pedal of span 1: not under the next chord (' + q1.join(' ') + ')');
}

// ---- the commands: one undo step each, the sequence turned and moved
const set = chords => { Doc.dispatch([{ op: 'set', path: ['progs', 0, 'chords'], value: chords }], { label: 'TEST' }); };
const chords = () => M.song.progs[0].chords;
const degs = () => chords().map(ch => (ch.deg || ch.root) + ':' + ch.q + ':' + ch.beats).join(' ');
M.song.key = 0; M.song.scale = 'MAJOR';
set([{ deg: 'I', q: 'MAJ', beats: 4 }, { deg: 'IV', q: 'MAJ', beats: 2 }, { deg: 'V', q: '7', beats: 4, pedal: { note: 'G', span: 2 } }, { deg: 'VI', q: 'MIN', beats: 4 }]);
const undoN = () => Doc.history.length;
{
  let n = undoN();
  C.exec('prog.reverse', { p: 0 });
  check(degs() === 'VI:MIN:4 V:7:4 IV:MAJ:2 I:MAJ:4' && undoN() === n + 1, 'REVERSE, one undo step: ' + degs());
  check(same(H.pedalRuns(chords()), ['G', 'G', null, null]) && chords()[0].pedal && chords()[0].pedal.span === 2, 'the pedal reversed with its chords');
  Doc.undo(); n = undoN();
  C.exec('prog.rotate', { p: 0, d: 1 });
  check(degs() === 'IV:MAJ:2 V:7:4 VI:MIN:4 I:MAJ:4', 'ROTATE: the first chord last: ' + degs());
  Doc.undo();
  C.exec('prog.time', { p: 0, how: 'double' });
  check(chords().map(c => c.beats).join() === '2,1,2,2', 'DOUBLE TIME: each half as long');
  Doc.undo(); C.exec('prog.time', { p: 0, how: 'half' });
  check(chords().map(c => c.beats).join() === '8,4,8,8', 'HALF TIME: each twice as long');
  Doc.undo();
  C.exec('prog.fifth', { p: 0, d: 1 });
  check(degs() === 'V:MAJ:4 I:MAJ:2 II:7:4 III:MIN:4' && chords()[2].pedal.note === 'D', 'A FIFTH UP: the degrees and the pedal moved: ' + degs());
  Doc.undo();
  C.exec('prog.semitone', { p: 0, d: -1 });
  check(chords()[0].deg === 'VII' || chords()[0].deg === 'bI' || /VII$/.test(chords()[0].deg), 'A SEMITONE DOWN: I to ' + chords()[0].deg);
  Doc.undo();
  C.exec('prog.relative', { p: 0 });
  check(degs().startsWith('VI:MIN:4 II:MIN:2'), 'TO THE RELATIVE: C to A minor, F to D minor: ' + degs());
  Doc.undo();
  C.exec('prog.parallel', { p: 0 });
  check(degs().startsWith('I:MIN:4 IV:MIN:2'), 'TO THE PARALLEL: major to minor: ' + degs());
  Doc.undo();
  check(degs() === 'I:MAJ:4 IV:MAJ:2 V:7:4 VI:MIN:4', 'undo brings it back');
  // one chord
  C.exec('chord.fifth', { p: 0, i: 0, d: 1 });
  check(chords()[0].deg === 'V' && chords()[0].q === 'MAJ', 'a chord a fifth up: I to V');
  C.exec('chord.semitone', { p: 0, i: 0, d: 1 });
  check(chords()[0].deg === 'bVI' && chords()[0].q === 'MAJ', 'then a semitone up: bVI');
  Doc.undo(); Doc.undo();
  n = undoN();
  C.exec('chord.voicing', { p: 0, i: 0, notes: [48, 64, 67, 72] }, { merge: 'drag:1' });
  C.exec('chord.voicing', { p: 0, i: 0, notes: [48, 64, 67, 76] }, { merge: 'drag:1' });
  check(same(chords()[0].voicing, [-12, 4, 7, 16]) && undoN() === n + 1, 'VOICES: a drag kept as the voicing, one undo step');
  C.exec('chord.voicing', { p: 0, i: 0, notes: [64, 67, 72] });
  check(!chords()[0].voicing && chords()[0].inv === 1, 'dragged into the first inversion: inv 1, no voicing');
  C.exec('chord.voicing', { p: 0, i: 0, notes: null });
  C.exec('chord.addBass', { p: 0, i: 1 });
  check(chords()[1].addBass === 1, 'ADD BASS on');
  C.exec('chord.addBass', { p: 0, i: 1 });
  check(!chords()[1].addBass, 'and off');
  C.exec('chord.pedal', { p: 0, i: 0, note: 'C', span: 3 });
  check(same(H.pedalRuns(chords()), ['C', 'C', 'C', 'G']), 'a PEDAL over three chords (the V\'s own taken over, its last chord still under G)');
  C.exec('chord.pedal', { p: 0, i: 1, note: null });
  check(same(H.pedalRuns(chords()), ['C', null, null, 'G']), 'no pedal from the second on: the first keeps its own');
  C.exec('chord.pedal', { p: 0, i: 0, note: 7, span: 2 });
  check(chords()[0].pedal.note === 'G' && chords()[0].pedal.span === 2, 'a pedal by pitch class: G, two chords');
  C.exec('chord.remove', { p: 0, i: 0 });
  check(chords()[0].pedal && chords()[0].pedal.note === 'G' && chords()[0].pedal.span === 1, 'its first chord deleted, the pedal holds on under the next');
  Doc.undo();
  C.exec('prog.chords', { p: 0, chords: [{ deg: 'ii', q: 'M7', beats: 4 }, { root: 'G', q: '7', beats: 4, add_bass: 1, pedal: 'D', span: 1 }] });
  check(degs() === 'II:M7:4 G:7:4' && chords()[1].addBass === 1 && chords()[1].pedal.note === 'D', 'the chords set at once (SPL\'s way)');
  check(!C.when('prog.chords', { p: 0, chords: [{ q: 'MAJ' }] }), 'a chord with no degree and no root: refused');
  Doc.undo();
}

// ---- views, scales, the arrangement, following
{
  check(C.when('chords.view', { v: 1 }) && !C.when('chords.view', { v: 2 }), 'two views: SEQUENCE and VOICES');
  C.exec('chords.view', { v: 1 }); check(ctx.S88State.U.chords.view === 1, 'VOICES chosen');
  C.exec('chords.view', { v: 0 });
  const list = A.scaleList(M.song);
  check(list.length === M.SCALE_NAMES.length && list.filter(x => x.on).length === 1 && list.find(x => x.on).name === 'MAJOR', 'every scale listed, MAJOR lit');
  C.exec('song.mode', { value: M.SCALE_NAMES.indexOf('DORIAN') });
  check(M.song.scale === 'DORIAN' && A.scaleList(M.song).find(x => x.on).name === 'DORIAN', 'a scale chosen from the list: DORIAN');
  Doc.undo();
  if (M.song.progs.length < 2) C.exec('prog.new', {});
  C.exec('prog.toArrange', { p: 1, k: -1 });
  check(M.song.scenes.every(sc => sc.prog === M.song.progs[1].id) && A.progScenes(M.song, 1).length === M.song.scenes.length, 'to every scene: each plays it');
  check(A.progTargets(M.song, 1).every(x => x.on), 'the targets say so');
  Doc.undo();
  C.exec('prog.toArrange', { p: 1, k: 0 });
  check(M.song.scenes[0].prog === M.song.progs[1].id, 'to one scene by its index');
  Doc.undo();
  const fc = A.followCount(M.song);
  check(fc.pitched.length > 0, 'the pitched tracks counted');
  C.exec('follow.none', {});
  check(A.followCount(M.song).following === 0, 'NONE FOLLOW');
  Doc.undo();
  const script = A.progScript(M.song, 0);
  check(/progression\(/.test(script) && /use "songs"/.test(script), 'the sequence as an SPL program');
}

// ---- LOOP: its clock, the chord it is on, stopped by STOP's way
{
  set([{ deg: 'I', q: 'MAJ', beats: 4 }, { deg: 'IV', q: 'MAJ', beats: 4 }]);
  M.song.bpm = 120;
  const hist = Doc.history.length, json = JSON.stringify(M.song);
  let t = 1000; const perf0 = ctx.performance; ctx.performance = { now: () => t };
  C.exec('prog.loop', { p: 0 });
  check(A.chordLoop.on() && A.chordLoop.p() === 0 && A.playingChord(0) === 0, 'LOOP on: the first chord');
  t += 2100; check(A.chordLoop.at() === 1 && A.playingChord(0) === 1, 'four beats on (two seconds at 120): the second');
  t += 2000; check(A.chordLoop.at() === 0, 'round again');
  check(Doc.history.length === hist && JSON.stringify(M.song) === json, 'the song and its history untouched');
  check(A.auditioning(), 'it counts as auditioning (Escape stops it)');
  A.auditionStop();
  check(!A.chordLoop.on() && A.playingChord(0) === -1, 'stopped');
  C.exec('prog.loop', { p: 0 }); C.exec('prog.loop', { p: 0 });
  check(!A.chordLoop.on(), 'LOOP again: off');
  ctx.performance = perf0;
}

// ---- sets: kept, listed in another song's key, renamed, removed
{
  set([{ deg: 'I', q: 'MAJ', beats: 4 }, { root: 'F', q: 'MAJ', beats: 4 }]);
  M.song.progs[0].name = 'KEPT';
  const factory = A.chordSets(M.song).filter(g => g.factory);
  check(factory.length >= 1 && factory.every(g => g.seqs.every(q => q.chords.length > 0)), 'the factory\'s sets: the library\'s groups, each with chords');
  await C.exec('prog.set.keep', { p: 0, set: 'mine' });
  await new Promise(r => setTimeout(r, 10));
  let mine = A.chordSets(M.song).find(g => g.name === 'MINE');
  check(!!mine && !mine.factory && mine.seqs.length === 1 && mine.seqs[0].name === 'KEPT', 'KEEP IN A SET: the set MINE has it');
  // another song in D: the kept sequence comes in moved there (the fixed root F to G)
  M.newSong(); Doc.load(M.song); M.song.key = 2;
  mine = A.chordSets(M.song).find(g => g.name === 'MINE');
  check(mine && mine.seqs[0].chords[0].deg === 'I' && mine.seqs[0].chords[1].root === 'G', 'in another song, in D: I stays I, F becomes G');
  const n = M.song.progs.length;
  C.exec('prog.set.add', { set: 'MINE', i: 0 });
  check(M.song.progs.length === n + 1 && M.song.progs[n].name === 'KEPT', 'a kept sequence added to the song');
  const g0 = A.chordSets(M.song).find(g => g.factory && g.seqs.length);
  C.exec('prog.set.add', { set: g0.name, i: 0 });
  check(M.song.progs.length === n + 2, 'a factory one too');
  await C.exec('prog.set.rename', { set: 'MINE', value: 'OURS' }); await new Promise(r => setTimeout(r, 10));
  check(!A.chordSets(M.song).some(g => g.name === 'MINE') && A.chordSets(M.song).some(g => g.name === 'OURS' && g.seqs.length === 1), 'the set renamed');
  Host.confirm = (o, yes) => yes();
  await C.exec('prog.set.remove', { set: 'OURS', i: 0 }); await new Promise(r => setTimeout(r, 10));
  check(!A.chordSets(M.song).some(g => g.name === 'OURS'), 'its last sequence taken out: the set is gone');
}

// ---- an old song: loads as it was, and plays as it did
{
  const old = JSON.parse(readFileSync(join(ui, 'songs', 'river.json'), 'utf8'));
  const mig = S.migrate(old);
  check(S.validate(mig).length === 0, 'an old song (river) migrates and validates');
  check(mig.progs.every(pr => pr.chords.every(ch => ch.voicing === undefined && ch.addBass === undefined && ch.pedal === undefined)), 'its chords gain no voicing, added root or pedal');
  const s2 = JSON.parse(JSON.stringify(mig)); s2.progs[0].chords[0].voicing = [0, 4, 7]; s2.progs[0].chords[0].addBass = 1; s2.progs[0].chords[0].pedal = { note: 'C', span: 2 };
  check(S.validate(s2).length === 0, 'and a song with them validates: ' + S.validate(s2).slice(0, 2).join('; '));
}

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
