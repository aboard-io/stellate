// The machine's core alone (docs/STELLATE88.md 48): the song's kernel, the commands, the screen's state and the pages'
// logic (ui/os/app), loaded with no toolkit, no canvas, no DOM and no page drawn, as a phone's native app or the
// accessible surface would load them. Each page split so far is used through C.describe and C.act alone: every
// control described as data, and worked by name. The host is the headless one (ui/os/host/host.js).
//   node tests/core.test.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = join(root, 'ui');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

// the core, in the order ui/script.html loads it: the words, the engine's interface (but the browser's backend), then the
// packages of ui/os/packages.json. No surface has a file here
const PK = JSON.parse(readFileSync(join(ui, 'os', 'packages.json'), 'utf8')).packages.filter(p => !p.bootstrap && !p.lazy);
const files = n => PK.filter(p => p.name === n).flatMap(p => p.files.map(f => p.dir === '..' ? f : 'os/' + p.dir + '/' + f));
const WORDS = ['fluent.js', 'catalog.js', 'catalog-en.js', 'index.js'].map(f => 'lib/l10n/' + f).concat('music-labels.js');
export const CORE = WORDS.concat(['model.js', 'midi-io.js', 'sound-carry.js', 'song-automation.js', 'bridge.js', 'os/host/host.js'], ['music', 'doc', 'composer', 'library', 'core'].flatMap(files));
export const APP = files('app');

// an engine that answers every call (the commands' edits go to it as they would to the real one)
const calls = [], listeners = {};
const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, Promise, performance, TextEncoder, TextDecoder, URLSearchParams, atob, btoa, Uint8Array };
ctx.window = ctx; ctx.globalThis = ctx;
ctx.__JUCE__ = { backend: { addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); }, emitEvent: (n, d) => {
  if (n !== '__juce__invoke') return;
  calls.push(d.params[0]);
  const result = d.params[0] === 'status' ? JSON.stringify({ transport: { playing: false } }) : true;
  Promise.resolve().then(() => (listeners.__juce__complete || []).forEach(f => f({ promiseId: d.resultId, result })));
} } };
vm.createContext(ctx);
for (const f of CORE.concat(APP)) vm.runInContext(readFileSync(join(ui, f), 'utf8'), ctx, { filename: f });

check(!ctx.S88K && !ctx.S88G && !ctx.S88V && !ctx.document, 'no toolkit, no drawing, no screen, no DOM');
// and none of the core's own files names them, even where it is not run here
for (const f of ['os/host/host.js'].concat(files('music'), files('doc'), files('core'), APP)) {
  const src = readFileSync(join(ui, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/if \([^\n]*typeof document !== 'undefined'[\s\S]*?\n  \}/g, ''); // (what runs only where there is a page: a file fetched when a song needs it)
  check(!/S88K\b|S88G\b|S88V\b|\bdocument\.|getContext/.test(src), f + ': no toolkit, drawing, screen or DOM in it');
}
const { S88: M, S88C: C, S88Doc: Doc, S88Host: Host, S88App: A } = ctx;
M.newSong(); Doc.load(M.song);
if (process.env.IDS) (await import('fs')).writeFileSync(process.env.IDS, C.all().map(c => c.id).join('\n'));
check(C.all().length >= 600, 'every page\'s commands in the core, but the screens\' own: ' + C.all().length);
check(!!M.song && M.song.progs.length > 0 && M.song.sections.length > 1, 'a song, with its parts and its chord sequences');

// ---- CHORDS through the descriptions alone, as a surface would: list the page's commands, describe, act
const page = C.all().filter(c => /^(chord|prog|chords|scene\.prog|song\.tuning|tuning)\./.test(c.id) || c.id === 'scene.prog');
check(page.length >= 20, 'CHORDS\' commands, in the core: ' + page.length);
const kinds = {};
for (const c of page) { const d = C.describe(c.id, { p: 0, i: 0, k: 0, d: 1, lib: 0, where: 'song' }); kinds[d.kind] = (kinds[d.kind] || 0) + 1;
  if (typeof d.label !== 'string' || !d.label || typeof d.enabled !== 'boolean' || !d.kind) check(false, 'a description for ' + c.id); }
check(kinds.choice >= 5 && kinds.action >= 5 && kinds.ask >= 1, 'described: ' + JSON.stringify(kinds));

// the chord editor, worked by name: select a chord, change its quality and bass by place in the list, its length
check(C.act('chord.select', { p: 0, i: 0 }) !== false && M.song.progs[0].chords[0], 'a chord selected');
const q = C.describe('chord.q', { p: 0, i: 0 });
check(q.kind === 'choice' && q.opts.includes('M7') && q.text === M.song.progs[0].chords[0].q, 'QUALITY: its choices and the one now (' + q.text + ')');
C.act('chord.q', { p: 0, i: 0 }, q.opts.indexOf('M7'));
check(M.song.progs[0].chords[0].q === 'M7' && C.describe('chord.q', { p: 0, i: 0 }).text === 'M7', 'QUALITY changed by its place in the list');
const b = C.describe('chord.bass', { p: 0, i: 0 });
check(b.kind === 'choice' && b.opts[0] === '—' && b.value === 0, 'BASS: none first, and none now');
C.act('chord.bass', { p: 0, i: 0 }, b.opts.indexOf('E'));
check(M.song.progs[0].chords[0].bass === 'E' && C.describe('chord.bass', { p: 0, i: 0 }).text === 'E', 'a bass note by its place (the command takes the note)');
const n = C.describe('chord.beats', { p: 0, i: 0 });
check(n.kind === 'number' && n.min === 0.25 && n.max === 64, 'LENGTH: a number, a quarter to 64');
C.act('chord.beats', { p: 0, i: 0 }, 6);
check(M.song.progs[0].chords[0].beats === 6, 'its length set');
// what cannot run says why; what asks, asks the host (headless: no answer, nothing done)
const off = C.describe('chord.q', { p: 0, i: 999 });
check(!off.enabled && /chord/.test(off.why), 'a chord that is not there: not enabled, and why (' + off.why + ')');
const name0 = M.song.progs[0].name;
check(C.act('prog.rename', { p: 0 }) === 'asked' && M.song.progs[0].name === name0, 'RENAME asks the host for its answer');
C.act('prog.rename', { p: 0, value: 'VERSE' });
check(M.song.progs[0].name === 'VERSE', 'and with one, renames');
// the song's own values: TEMPO a number, KEY a choice
const bpm = C.describe('song.bpm'); C.act('song.bpm', {}, 133);
check(bpm.kind === 'number' && bpm.min === M.BPM_MIN && M.song.bpm === 133 && C.describe('song.bpm').text === '133', 'TEMPO: a number, set');
const key = C.describe('song.key'); C.act('song.key', {}, key.opts.indexOf('F#'));
check(key.kind === 'choice' && C.describe('song.key').text === 'F#', 'KEY: a choice, set by its place');
// undo is the kernel's, any surface's
const h = Doc.history.length; C.act('edit.undo'); check(Doc.history.length === h - 1 && C.describe('song.key').text !== 'F#', 'UNDO');
check(Host.said.length > 0, 'what the commands said went to the host: "' + Host.said[Host.said.length - 1] + '"');
check(typeof A.chordLib === 'function' && A.chordLib(M.song).length > 0, 'the page\'s shared logic is the core\'s (S88App)');

// ---- MOD by name: an LFO's shape (a choice), its rate (a number), a route added and pointed, and MODULATE from a control
const t0 = M.song.tracks.findIndex(tr => tr.mode !== 3 && tr.patch && tr.patch.lfo); A.selectTrack(t0);
const mods = C.all().filter(c => /^(lfo|mod)\./.test(c.id)); check(mods.length >= 15, 'MOD\'s commands, in the core: ' + mods.length);
const sh = C.describe('lfo.shape', { k: 0 });
check(sh.kind === 'choice' && sh.opts.length > 3, 'LFO SHAPE: a choice of ' + sh.opts.length);
C.act('lfo.shape', { k: 0 }, 2); check((A.patch().lfo[0].shape | 0) === 2 && C.describe('lfo.shape', { k: 0 }).value === 2, 'the shape set by its place');
const dl = C.describe('lfo.delay', { k: 0 }); C.act('lfo.delay', { k: 0 }, 1500);
check(dl.kind === 'number' && A.patch().lfo[0].delay === 1500 && C.describe('lfo.delay', { k: 0 }).text === '1.5s', 'LFO DELAY: a number, read as time (' + C.describe('lfo.delay', { k: 0 }).text + ')');
const free = (A.patch().mod || []).filter(A.modLo.assigned).length;
C.act('mod.add', { g: 0 }); check((A.patch().mod || []).filter(A.modLo.assigned).length === free + 1 || free >= (M.MAX_ROUTES || 32), 'ADD A ROUTE');
const dest = A.destFor('lfo.rate', { k: 1 });
check(dest && dest.id === 'LFO 2 RATE' && dest.t === t0, 'a control knows the destination it is (' + (dest && dest.id) + ')');
C.act('mod.modulate', { dst: dest.id, t: dest.t });
check(A.routesTo(dest).length === 1 && ctx.S88State.U.page === 'mod', 'MODULATE: a route to it, and the host asked to show MOD');

// ---- MIX and the desk by name: an insert added, its type and a setting by place, a bus and a track sent to it,
// a send, a level; a flat mix asks first (headless: no answer, nothing done)
const mixes = C.all().filter(c => /^(mix|insert|bus|pad|track\.(level|pan|send|role|out|eq|width|phase))/.test(c.id)); check(mixes.length >= 50, 'MIX\'s and the desk\'s commands, in the core: ' + mixes.length);
const tm = 1, ia = { t: tm, slot: 0 }; C.act('insert.add', { t: tm, type: 'FUZZLAB' });
check(A.inserts(M.song.tracks[tm]).length >= 1 && C.describe('insert.type', ia).text === A.inserts(M.song.tracks[tm])[0].type, 'an insert added, and its type described (' + C.describe('insert.type', ia).text + ')');
const it = C.describe('insert.type', ia); C.act('insert.type', ia, it.opts.indexOf('LIMITLAB'));
check(it.kind === 'choice' && A.inserts(M.song.tracks[tm])[0].type === 'LIMITLAB', 'INSERT TYPE: a choice, set by its place');
const ip = C.describe('insert.param', Object.assign({ k: 0 }, ia)); C.act('insert.param', Object.assign({ k: 0 }, ia), 33);
check(ip.kind === 'number' && A.inserts(M.song.tracks[tm])[0].p[0] === 33, 'an insert setting: a number, set');
check(C.describe('insert.key', ia).kind === 'choice' && C.describe('insert.key', ia).opts[0] === 'ITSELF', 'Limitlab\'s KEY: ITSELF first');
Doc.dispatch([{ op: 'set', path: ['buses'], value: [] }]); C.act('bus.add'); const out = C.describe('track.out', { t: tm });
check(out.kind === 'choice' && out.opts.length === 3 && out.opts[0] === 'MASTER' && out.opts[2] === 'A NEW BUS', 'OUTPUT: the master, the bus and a new one (' + out.opts.join(', ') + ')');
C.act('track.out', { t: tm }, 1); check(M.song.tracks[tm].out === 1, 'a track sent to the bus');
C.act('bus.add', { type: 'DELAYLAB' }); const sent = C.describe('track.send', { t: tm, k: 1 }); C.act('track.send', { t: tm, k: 1 }, 40);
check(M.song.buses[1].inserts[0].type === 'DELAYLAB' && sent.kind === 'number' && M.song.tracks[tm].sends[1] === 40, 'a bus with Delaylab on it, and a send to it: a number, set');
const dv = C.describe('insert.param', { g: 1, slot: 0, k: 0 }); C.act('insert.param', { g: 1, slot: 0, k: 0 }, 2); check(M.song.buses[1].inserts[0].p[0] === 2, 'a setting of a bus\'s effect, by its place (' + dv.kind + ')');
C.act('track.level', { t: tm }, 64); check(M.song.tracks[tm].level === 64 && C.describe('track.level', { t: tm }).kind === 'number', 'LEVEL: a number, set');
C.act('mix.flat'); check(M.song.tracks.every(tr => tr.level === 80), 'FLAT MIX does not ask: undo puts the mix back');
const sn = M.song.name; M.song.name = 'KEPT'; C.act('song.init'); check(M.song.name === 'KEPT', 'EMPTY SONG asks first: headless, nothing done'); M.song.name = sn;

console.log(failures ? failures + ' FAILED' : 'the core: ok');
process.exit(failures ? 1 : 0);
