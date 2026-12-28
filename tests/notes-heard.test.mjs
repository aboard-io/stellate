// node tests/notes-heard.test.mjs — the desk uses the actual grid and pointer handlers.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
const require = createRequire(import.meta.url);
const H = require('./headless.js').boot({});
await H.ready;
const { M } = H, { S88C: C, S88Doc: D, S88Lock: L, S88Edits: E, S88Heard: R, S88App: A } = window;
const start = M.song, saved = JSON.stringify(start);
let total = 0, old = 0, off = 0, visits = 0;
for (const [k] of start.sections.entries()) {
  const scene = E.sceneOf(start, k);
  for (const [i, track] of start.tracks.entries()) {
    const p = track.patterns[scene.pats[i]];
    if (!p || track.mode === 3) continue;
    const { count, length } = R.pass(start, track, p.len, k);
    for (let j = 0; j < count; ++j) {
      const at = E.sectionStart(start, k) * 16 + j * length;
      const pass = R.pass(start, track, p.len, k, at / 16);
      assert.equal(pass.index, j);
      const rows = R.view(start, track, pass.from).pattern(p).notes;
      p.notes.forEach((q, n) => {
        const key = L.follow(start, track, at + q.s * M._internal.DIV_STEPS[track.div], q.n);
        if (!j) { ++total; old += +(key !== q.n); }
        ++visits;
        off += +(rows[n].n !== key);
      });
    }
  }
}
assert.equal(off, 0);
assert.equal(total, 1072);
const t = 3, tr = start.tracks[t], pi = E.sceneOf(start, 0).pats[t], p = tr.patterns[pi];
const pair = n => [n.s, n.n], rows = R.view(start, tr, 0).pattern(p).notes;
const rendered = H.eng('render', [t, pi, 4]);
assert.deepEqual(rows.map(pair), rendered.map(pair));
assert.notDeepEqual(p.notes.map(pair), rendered.map(pair));
assert.equal(JSON.stringify(M.song), saved);
console.log({ total, old, visits, off, engine: rendered.length });
const many = { ...p, notes: Array.from({ length: 500 }, (_, j) => ({ ...p.notes[j % p.notes.length], s: j % p.len })) };
const times = [];
for (let i = 0; i < 250; ++i) {
  const a = performance.now();
  R.view(start, tr, 0).pattern(many);
  times.push(performance.now() - a);
}
console.log('500 notes, ms median / p95', ...[125, 237].map(i => times.sort((a,b) => a-b)[i].toFixed(3)));
for (const except of [{ mode: 3 }, { mode: 4 }, { follow: 'OFF' }, { tuning: {} }])
  assert.equal(R.view(start, { ...tr, ...except }, 16).pattern(p), p);
assert.equal(R.pass(start, tr, 16, 0, 1.5).different, true);
assert.equal(R.pass(start, tr, 16, 0, 1.5).from, 16);
assert.equal(R.pass(start, tr, 16, 0).from, 0);
assert.equal(R.pass(start, { ...tr, div: 2 }, 32, 0, 2.5).from, 32);

// A real live recording one step into chord two. The engine has already written it.
const sc = start.scenes[0], rec = sc.pats[t];
H.eng('launchScene', [0]);
H.eng('transport', [{ mode: 'PATTERN', rec: 1 }]);
H.eng('play');
H.engAudio(17 * 15 / start.bpm, 0);
H.eng('liveNoteOn', [t, 74, 90]);
H.engAudio(.2, 0);
H.eng('liveNoteOff', [t, 74]);
H.engAudio(.1, 0);
H.eng('stop');
H.engAudio(.1, 0);
const got = H.eng('getSong'), song = typeof got === 'string' ? JSON.parse(got) : got;
const recorded = song.tracks[t].patterns[rec].notes.at(-1);
assert.deepEqual(pair(recorded), [17, L.write(start, tr, 81, 7400).n]);
assert.equal(R.view(start, tr, 64).read(recorded).n, 74);
D.engineSong(song, 'RECORDED');
D.undo();
assert.equal(JSON.stringify(M.song), saved);

// Draw, drag along one row over a change, nudge, paste and undo.
const d = await require('../tools/compose/desk.cjs').desk(H);
d.go(0, t);
d.tool('roll.draw');
const raw = () => M.song.tracks[t].patterns[pi].notes.at(-1), last = () => d.pat().notes.at(-1);
d.grid.see(74);
d.note(10, 74, 2);
assert.deepEqual(pair(last()), [10, 74]);
const before = JSON.stringify(M.song);
d.tool('roll.select');
const drag = (s, n, to, pitch) => {
  const a = d.grid.at(s, n, .25), b = d.grid.at(to, pitch, .25);
  d.grid.down(a); d.grid.move(b); d.grid.up(b);
};
drag(10, 74, 17, 74);
assert.deepEqual(pair(last()), [17, 74]);
assert.equal(raw().n, recorded.n);
D.undo();
assert.equal(JSON.stringify(M.song), before);
drag(10, 74, 17, 76);
assert.deepEqual(pair(last()), [17, 76]);
d.run('sel.nudge', { dn: 12 });
assert.equal(last().n, 88);
d.run('sel.nudge', { dn: -12 });
const written = raw().n;
d.run('sel.copy');
d.run('sel.paste', { at: 6 });
assert.deepEqual(pair(raw()), [6, written]);
assert.notEqual(last().n, 76);
D.undo();
assert.deepEqual(pair(last()), [17, 76]);
C.exec('note.add', { notes: [{ s: 20, n: 74 }] });
assert.equal(raw().n, 74, 'unqualified commands still write keys');
D.undo();

// Exercise the Step listener without a page.
let listen;
const noop = () => {};
globalThis.document = { head: { append: noop }, querySelector: () => null };
Object.assign(window.S88Plain, { h: noop, icon: noop, ICONS: {} });
window.S88DawRecord = { listen(f) { listen = f; }, began: noop, use: noop, K: { type: true }, on: () => false };
require('../ui/daw-note-record.js');
const step = window.S88DawNoteRecord({ paint: noop });
step.buttons({ t, pi, beat: 4, spb: 16, pat: d.pat, pitch: R.view(M.song, tr, 0), sel: () => [], tr,
  run: d.run, redraw: noop, see: noop, alive: () => true });
step.turn(true);
step.to(22);
listen(74, 90); listen(74, 0);
assert.deepEqual(pair(last()), [22, 74]);
assert.equal(raw().n, L.write(M.song, tr, 22, 7400).n);
D.undo();
assert.deepEqual(pair(last()), [17, 76]);
assert.deepEqual(C.argErrors, []);
console.log('Draw, drag, step, record, paste and undo passed');

// Cross-track paste carries the source sound, even when the destination does not follow.
step.turn(false);
d.run('sel.set', { idxs: [d.pat().notes.length - 1] });
d.run('sel.copy');
d.go(0, 4);
if (E.sceneOf(start, 0).pats[4] < 0) d.go(1, 4);
d.run('sel.paste', { at: 8 });
assert.equal(d.pat().notes.at(-1).n, 76);
D.undo();
d.go(0, t);

// A local step on pass two, a chord lock and a key that no written note reaches.
const fresh = JSON.parse(saved), track = fresh.tracks[t];
track.patterns[pi].len = 16;
track.patterns[pi].notes = [];
track.lock = { to: 'chord', pull: 100 };
track.follow = 'CHORD TONES';
D.load(fresh);
C.front({ track: t, pattern: pi });
const view = R.view(M.song, M.song.tracks[t], 16), host = window.S88Host;
const keys = Array.from({ length: 12 }, (_, i) => 60 + i);
const unreachable = keys.find(n => Math.abs(view.write(2, n).off) >= 100);
const notice = window.S88L10n.t('notes-nearest');
host.said.length = 0;
C.exec('note.add', { heardAt: 16, notes: [{ s: 2, n: unreachable }] });
assert.equal(raw().n, L.write(M.song, track, 18, unreachable * 100).n);
assert.equal(host.said.filter(s => s === notice).length, 1);
const line = L.linesAt(M.song, track, track.lock, 18);
const n = line[L.nearest(line, unreachable * 100)].c / 100;
assert.equal(A.lock.row(M.song, t, 18, unreachable).n, n);
C.exec('note.add', { heardAt: 16, notes: [{ s: 5, n }] });
assert.equal(host.said.filter(s => s === notice).length, 1);
assert.equal(view.read(raw()).n, n);
assert.equal(A.noteChordAt(2, n, C.ctx(), 16).name, window.S88Chords.name(view.symbol(2), M.song));
assert.deepEqual(C.argErrors, []);
console.log('Clipboard, pass, lock, warning and chord name passed');

// The Write panel works in absolute bars, both hands over the same progression.
assert.ok((await C.run('score.begin', { meter: '4/4', key: 'C', bars: 4 })).ok);
assert.ok((await C.run('score.under', { bars: '1-4', chords: 'C F G C', style: 'broken' })).ok);
const duet = JSON.parse(JSON.stringify(M.song));
for (const tr of duet.tracks) tr.follow = 'DEGREE';
D.load(duet);
const atBar = { heardAt: 16, bars: '2' };
const notesOf = () => A.score.about(M.song, atBar).parts.map(part => part.notes.map(n => n.n));
assert.ok((await C.run('score.write', { heardAt: 16, bar: 2, right: 'f5 a5', left: 'f3 a3' })).ok);
assert.deepEqual(notesOf(), [[77, 81], [53, 57]]);
assert.ok((await C.run('score.change', { ...atBar, hand: 'right', how: 'octave', by: -1 })).ok);
assert.deepEqual(notesOf(), [[65, 69], [53, 57]]);
assert.ok((await C.run('score.chord', { ...atBar, chords: 'G', style: 'broken' })).ok);
assert.ok(notesOf()[1].length && notesOf()[1].every(n => [7, 11, 2].includes(n % 12)));
assert.deepEqual(C.argErrors, []);
console.log('Typed lines, octave and two-hand chord change passed');

// Read the dock's actual title and use its handlers without creating a page.
const B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });
const soul = B.build(null, { genre: 'SOUL', seed: 3 });
D.load(soul);
const songBefore = JSON.stringify(M.song), bass = M.song.tracks[1];
const U = { tab: 'notes', k: 0, t: 1 };
const g = { U, paint: noop, nice: x => x, color: noop, TR: { midiInto: () => -1 },
  patAt: (k, t) => E.sceneOf(M.song, k).pats[t], chordName: c => window.S88ChordWhy.name(c, M.song) };
window.S88Plain.h = (tag, props, ...children) => ({ tag, props, children });
window.S88SynthIcons = { of: () => ({ id: 'bass' }) };
require('../ui/daw-notes.js');
require('../ui/daw-dock.js');
g.N = window.S88DawNotes(g);
const dock = window.S88DawDock(g, { isPhone: () => true, browser: () => false });
const controls = () => dock.said().children[1].children[1].children;
const title = () => controls()[1].children[0];
assert.equal(title(), 'Bar 1 · A7');
assert.match(controls()[2].props['aria-label'], /Bar 3 · F♯m7/);
controls()[2].props.onclick();
assert.equal(title(), 'Bar 3 · F♯m7');
assert.equal(g.N.position(0, 1, 16).from, 32);
controls()[2].props.onclick();
assert.equal(title(), 'Bar 1 · A7');
controls()[0].props.onclick();
assert.equal(title(), 'Bar 4 · F♯m7');
controls()[0].props.onclick();
assert.equal(title(), 'Bar 2 · A7');
assert.equal(JSON.stringify(M.song), songBefore);

// Later bars count from the start of the song. Compare the entire progression.
const pairs = JSON.parse(songBefore);
pairs.sections = [pairs.sections[0], pairs.sections[0]];
const prog = pairs.progs.find(q => q.id === E.sceneOf(pairs, 0).prog);
const [a7, fs] = prog.chords;
prog.chords = [a7, a7, a7, fs].map(c => ({ ...c, beats: 4 }));
pairs.tracks[1].patterns[E.sceneOf(pairs, 1).pats[1]].len = 32;
D.load(pairs);
U.k = 1;
assert.equal(title(), 'Bars 5–6 · A7');
controls()[2].props.onclick();
assert.equal(title(), 'Bars 7–8 · A7');
assert.equal(R.pass(M.song, bass, 16, 1, 5).first, 6);
const same = { ...pairs, progs: pairs.progs.map(p => ({ ...p, chords: [a7] })) };
assert.equal(R.pass(same, bass, 16, 0).different, false);
assert.equal(R.pass(pairs, { ...bass, follow: 'OFF' }, 16, 0).different, false);
console.log('Clip title, chord spelling, skip, wrap and multi-bar changes passed');
