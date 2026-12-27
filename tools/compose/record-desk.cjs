// A PART PLAYED IN WITH NO PAGE. Record, the count-in, the letters and the menus are the page's own code (ui/daw-playing.js,
// ui/daw-note-record.js, ui/daw-writing.js) on the paper of paper.cjs; the notes are written by the real engine, which runs on the
// same clock as the page: so many samples for each millisecond. A player hears the count, and is a little early and a little late.
//   const d = await recordDesk(); await d.fresh(); await d.p.press('ne:rec'); await d.perform(line, { sloppy: 20 }); await d.p.press('ne:rec')
'use strict';
const fs = require('fs'), path = require('path'), { begin } = require('./session.cjs'), { paper } = require('./paper.cjs'), UI = path.resolve(__dirname, '../../ui');
const LETTERS = 'awsedftgyhujkolp', RATE = 48000;
/** the engine as the page has it in a browser @returns {Promise<{ call: (cmd: string, args: any[]) => any, run: (ms: number) => void, status: () => any }>} */
async function engine() {
  const m = await require(UI + '/s88engine.js')({ wasmBinary: fs.readFileSync(UI + '/s88engine.wasm'), print() {}, printErr() {} }); m._s88_init(RATE, 128);
  let owed = 0;
  return {
    call(cmd, args) { const s = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; }, a = s(cmd), b = s(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } },
    run(ms) { owed += ms * RATE / 1000; while (owed >= 128) { m._s88_process(128); owed -= 128; } },
    status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))),
  };
}
const OURS = /^(setSong|replaceSong|setValues|editSong|getSong|play|stop|locate|transport|allOff|allOffSoft|liveNoteOn|liveNoteOff|noteOn|noteOff|select|queuePattern|launchScene|scene|settings|fill|loop\w*)$/;
async function recordDesk() {
  const b = await begin(), { H, C, M } = b, A = window.S88App, E = window.S88Edits, O = window.S88Ops, S = () => M.song, eng = await engine(), wait = H.wait;
  H.replyOverride = (cmd, args) => { if (!OURS.test(cmd)) return undefined; const r = eng.call(cmd, args); return cmd === 'getSong' && typeof r !== 'string' ? JSON.stringify(r) : r; };
  const U = { k: 0, t: 0, tab: 'notes', shut: false, loop: false, pad: 0, view: 'arrange' }, plugs = {}, g = { U, said: [] };
  /** the page's time and the engine's, a hundredth of a second at a time; the page hears where it is as often as it does in a browser */
  const post = () => { const text = JSON.stringify(eng.status()); for (const f of H.listeners.s88status || []) f(text); }, go = async ms => { for (let left = ms, i = 0; left > 0; left -= 10) { const n = Math.min(10, left); eng.run(n); wait(n); if (++i % 3 === 0) post(); await H.tick(1); } };
  const frames = H.frames;
  H.wait = ms => { eng.run(ms); wait(ms); post(); }; H.frames = (n = 1) => { for (let i = 0; i < n; ++i) { eng.run(40); H.statusPatch = eng.status(); frames(1); } };
  const p = paper(b, () => draw());
  window.S88Daw ||= { plug: (k, f) => { plugs[k] = f; } };
  for (const f of ['kit/plain.js', 'kit/hold.js', 'kit/icons.js', 'kit/controls.js', 'kit/drum-icons.js', 'music-labels.js', 'kit/keybed.js', 'daw-keys.js', 'daw-playing.js', 'daw-note-record.js', 'daw-writing.js']) try { require(UI + '/' + f); } catch (e) { H.errors.push(f + ' ' + e.stack.split('\n').slice(0, 2)); }
  const P = window.S88Plain, h = P.h, nice = t => { const l = String(t).toLowerCase(); return l.charAt(0).toUpperCase() + l.slice(1); };
  const patAt = (k, t) => E.sceneOf(S(), k)?.pats[t] ?? -1, pat = () => S().tracks[U.t].patterns[patAt(U.k, U.t)], playing = () => !!A.playing();
  const aim = () => { A.U.track = U.t; A.U.page = 'notes'; const pi = patAt(U.k, U.t); if (pi >= 0) A.U.roll.editCell = { k: U.k, t: U.t, p: pi, existing: true }; };
  const run = (id, args, merge, label) => { aim(); const r = C.exec(id, args || {}, { confirmed: true, ...(merge && { merge }), ...(label && { label }) }); if (r === false) g.said.push(C.whyNot(id, args || {}) || id + ' can not be done'); return r; };
  // (ui/daw.js: play, goRound, captureLoop)
  let from = 0;
  const play = () => { if (playing()) { U.loop = false; C.exec('transport.stop'); } else if (U.loop) { from = 0; C.exec('scene.launch', { i: E.sceneIndex(S(), S().sections[U.k].scene), light: true }); } else C.exec('transport.play', { on: true }); };
  A.captureLoop = () => U.loop && S().sections[U.k] ? { start: E.sectionStart(S(), U.k) * 16, length: S().sections[U.k].bars * 16, origin: from * 16 } : null;
  Object.assign(g, { act: (id, a, m) => run(id, a, m) !== false, nice, paint: () => p.paint(), say: t => { if (t) g.said.push(String(t)); }, secName: k => nice(E.sceneOf(S(), k)?.name || ''), secStart: k => E.sectionStart(S(), k), patAt, play, playing,
    perBar: tr => 16 * ({ 0: 0.5, 1: 1, 2: 2 }[tr.div ?? 1] || 1), padsOf: tr => (tr.kit || []).map((x, i) => x.name || 'Pad ' + (i + 1)), color: () => '#27855a',
    homeNote: tr => { const all = tr.patterns.flatMap(q => q.notes.map(n => n.n)).sort((x, y) => x - y); return all.length ? all[all.length >> 1] : 62; } });
  const rec = window.S88DawNoteRecord(g), writing = window.S88DawWriting(g);
  const sel = () => A.U.roll.selKey === U.t + ':' + patAt(U.k, U.t) ? A.U.roll.sel : [];
  /** what the note editor lends to what is in its bar */
  const lent = () => ({ k: U.k, t: U.t, pi: patAt(U.k, U.t), pat, drum: S().tracks[U.t].mode === 3, spb: 16, beat: 4, grid: pat()?.len, names: g.padsOf(S().tracks[U.t]), col: '#27855a', tr: S().tracks[U.t], rows: [], sel, run, can: (id, a) => { aim(); return C.can(id, a || {}); }, front() {}, hear() {}, x: s => s * 14, sw: () => 14, RH: () => 15, redraw() {}, alive: () => true, focus() {}, see() {} });
  const MENUS = { time: 'Time', pitch: 'Pitch', loud: 'Loudness' };
  function draw() {
    aim(); const x = lent();
    if (!pat()) return [h('button', { 'data-k': 'addnotes', onclick: () => run('cell.newNotes', { k: U.k, t: U.t }) }, 'Add notes here')];
    const once = writing.menus(x);
    return [h('div', {}, h('button', { 'data-k': 'play', onclick: () => { play(); p.paint(); } }, playing() ? 'Stop' : 'Play'), A.capture.fresh() && h('button', { 'data-k': 'keepplaying', onclick: e => window.S88Performance.keep(g, e.currentTarget) }, 'Keep what I just played')),
      h('div', {}, rec.buttons(x), Object.entries(MENUS).map(([k, w]) => h('button', { 'data-k': 'ne:' + k, onclick: e => P.menu(e.currentTarget, once[k]()) }, w))), rec.strip(900)];
  }
  // (Keep is a choice of the file menu: ui/daw-files.js)
  require(UI + '/daw-performance.js');
  const settle = p.settle;
  p.settle = async () => { await go(250); await settle(); };
  let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
  const key = (type, n) => { const i = n - window.S88DawRecord.base(U.t); H.winH[type]?.({ type, key: LETTERS[i], code: 'Key' + LETTERS[i], target: document.body, preventDefault() {}, stopPropagation() {} }); };
  const hand = C.hand, d = {
    ...b, g, U, p, hand, S, pat, run, go, playing, no: null,
    /** a song with a beat, and a part of 4 bars that is empty (or has NOTES: bars that phrase.put reads) */
    async fresh(notes) {
      if (playing()) play(); if (M.transport.rec) C.exec('transport.rec'); await go(400);
      const s = Object.assign(M.newSong(), { v: window.S88Schema.VERSION, key: 0, scale: 'MAJOR', bpm: 104 }), read = l => l.split('|').flatMap((bar, j) => window.S88Phrase.read(bar.trim(), { key: 0, scale: 'MAJOR', bar: 16 }).notes.map(n => M.note({ s: n.s + j * 16, n: n.n, l: n.l, v: 100 })));
      s.tracks = [M.newTrack(0, { name: 'PIANO' }), M.newTrack(1, { name: 'BASS' })];
      s.tracks[0].patterns = [{ ...E.newPattern('A', 64), notes: notes ? read(notes) : [] }]; s.tracks[1].patterns = [{ ...E.newPattern('A', 64), notes: read('c2 c2 c2 c2|a1 a1 a1 a1|f1 f1 f1 f1|g1 g1 g1 g1') }];
      s.scenes = [{ id: 'a', name: 'VERSE', pats: [0, 0] }]; s.sections = [{ scene: 'a', bars: 4 }];
      window.S88Doc.load(s); window.S88Doc.history.length = 0; Object.assign(U, { k: 0, t: 0, loop: false }); P.typing = null; P.closeMenu?.(); document.activeElement = document.body; M.transport.quant = 100;
      window.S88DawRecord.typing(false); Object.assign(window.S88DawRecord.K, { count: 1, oct: { 0: 60 } }); seed = 1; g.said.length = 0; await go(600); p.paint(); hand.clear(); C.help.clear();
    },
    /** notes as they are now: when each begins, in sixteenths from the start of the part */
    now: () => (pat()?.notes || []).map(n => ({ at: n.s + (n.o || 0) / 100, n: n.n, l: n.l, v: n.v })).sort((x, y) => x.at - y.at || x.n - y.n),
    read: l => l.split('|').flatMap((bar, j) => { const r = window.S88Phrase.read(bar.trim(), { key: 0, scale: 'MAJOR', bar: 16 }); if (r.error || !r.notes?.length) throw new Error('Not a line of notes: ' + bar); return r.notes.map(n => ({ at: n.s + j * 16, n: n.n, l: n.l })); }),
    /** LINE is played on the letters from the next first beat. early: how many ms the whole hand is ahead; sloppy: how far from it each finger is; wrong: these notes (by place) are a step out. What was played is returned, in sixteenths */
    async perform(line, { early = 8, sloppy = 14, wrong = [], after = 0 } = {}) {
      // (the count tells where the first beat is; when the part goes round already it is the next time round)
      const each = 15000 / S().bpm, long = pat().len;
      for (let i = 0; i < 400 && !window.S88DawRecord.counting()?.beat && !playing(); ++i) await go(10);
      const C0 = window.S88DawRecord.counting(); let first;
      if (C0) { const at = C0.beat; while (window.S88DawRecord.counting()?.beat === at) await go(10); const left = window.S88DawRecord.counting(); first = performance.now() + (left ? (4 * window.S88DawRecord.K.count - at) * each * 4 : 0); }
      else { const pos = M.heardSteps() % long; first = performance.now() + (long - pos) * each; }
      first += after * each;
      const played = line.map((x, i) => { const off = -early + bell() * sloppy, t = first + x.at * each + off; return { on: t, off: t + x.l * each * 0.9, n: x.n + (wrong.includes(i) ? 2 : 0), at: x.at + off / each }; });
      const events = played.flatMap(q => [[q.on, 'keydown', q.n], [q.off, 'keyup', q.n]]).sort((x, y) => x[0] - y[0]);
      for (const [t, type, n] of events) { const ms = t - performance.now(); if (ms > 0) await go(ms); key(type, n); await H.tick(1); }
      return played;
    },
    /** a key that is a command's */
    async cut(keys, id, args) { ++p.keys; hand.saw({ hand: 'key', on: 'keyboard', by: keys }, () => run(id, args)); await p.settle(); },
    /** notes of the grid are pressed (rubbed out) or dragged, one motion each (tools/compose/desk.cjs has the grid itself) */
    async rub(which) { for (;;) { const i = pat().notes.findIndex(which); if (i < 0) return; hand.saw({ hand: 'press', on: 'notes', at: { s: pat().notes[i].s, n: pat().notes[i].n }, travel: 110 }, () => run('note.remove', { i })); await H.tick(1); } },
    async nudge(i, to) { const s = Math.round(to), n = pat().notes[i]; hand.saw({ hand: 'drag', on: 'notes', at: { s: n.s, n: n.n }, to: { s: to, n: n.n }, travel: 110 }, () => run('note.edit', { i, s, o: Math.round((to - s) * 100) })); await H.tick(1); },
    /** it goes round until so much of the part is left */
    async until(step) { for (let i = 0; i < 4000 && playing() && !(M.heardSteps() % pat().len >= step); ++i) await go(10); },
  };
  return d;
}
module.exports = { recordDesk };
