// THE DRAWER, MORE OF IT: keys to play with, recording what is played, the looper, and the two rooms for playing live (Perform).
// Modules for the DAW page's grid (docs/DAW.md), plugged in with S88Daw.plug.
//   Play it live   two pictures, each a way in: the song's parts as buttons (Remix), two songs on two decks (Decks), a loop of tape (Tape)
//   Keys           the chosen sound's keys, or a drum kit's pads, for a finger, a mouse, or the computer's letters. The letters
//                  play only while the lamp Play from the keys is lit, so they never fight the page's own. What is played can
//                  be recorded into the chosen part, which goes round while it is
//                  The note editor has the same keys in its own bar (ui/daw-note-record.js), so what is said here is said once
//   Loops          four loops of sound: what the chosen sound plays, or the microphone. Press one to record, again to play it,
//                  again to play over it
// What is held is kept here, not in what is drawn, so a note still ends when the page is painted under the hand.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops, P = window.S88Plain, { h, icon } = P, knob = window.S88Controls.control, S = () => M.song;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), LETTERS = 'awsedftgyhujkolp', DRUMS = 'qwertyuiasdfghjk', NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
const K = { type: false, touch: 100, oct: {}, src: 'sound', bars: 1, count: 1 }, held = new Map(); // (held: what holds it, a letter or a finger: { t, n })
let G = null; // (the page's helpers, as last given)

document.head.append(h('style', null, `
.py-keys { position: relative; display: flex; touch-action: none; user-select: none; -webkit-user-select: none; border-radius: 8px; overflow: hidden; background: #2a2d31; padding: 3px 3px 0 }
.pl .py-w { flex: 1; min-width: 0; margin: 0 1px; border-radius: 0 0 7px 7px; background: linear-gradient(#e9ecec, #fff 22%); box-shadow: 0 -5px 0 #dfe3e3 inset; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; padding: 0 0 12px; font-size: 12px; font-weight: 600; color: var(--pl-soft) } .pl .py-w b, .pl .py-b b { font-size: 13px; font-weight: 700; color: var(--pl-ink) }
.pl .py-b { position: absolute; top: 3px; height: calc((100% - 3px) * 0.64); border-radius: 0 0 6px 6px; background: linear-gradient(#17191c, #43484d 88%, #2a2d31); display: flex; flex-direction: column; justify-content: flex-end; align-items: center; padding: 0 0 8px } .pl .py-b b { color: #fff }
.pl .py-keys .on, .pl .py-pads .on { background: var(--c); color: #fff; box-shadow: var(--pl-sunk) } .pl .py-keys .on b, .pl .py-pads .on b { color: #fff }
.py-pads { display: grid; grid-auto-rows: 1fr; gap: 7px; touch-action: none; user-select: none; -webkit-user-select: none } .pl .py-pads button { min-width: 0; border-radius: 10px; background: linear-gradient(#fff, #e6e9e9); box-shadow: var(--pl-lift); font-size: 13px; font-weight: 600; padding: 4px; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px } .py-pads span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .py-pads small { font-size: 12px; font-weight: 700; color: var(--pl-soft) } .py-pads .on small { color: #fff }
.py-oct { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; white-space: nowrap; margin-right: 6px } .py-rec { gap: 10px !important } .pl .py-rec .lamp { min-height: 32px } .pl .py-rec .pl-b, .pl .py-side .pl-b { padding: 0 8px !important; width: 100% } .py-rec .dot, .py-dot { flex: none; width: 13px; height: 13px; border-radius: 50%; background: #d3270f } .pl .py-rec .go[aria-pressed=true] { background: #d3270f; color: #fff } .py-rec .go[aria-pressed=true] .dot { background: #fff; border-radius: 3px }
.py-loops { display: grid; grid-template-columns: minmax(0, 1fr) 168px; gap: 14px } .py-rings { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; align-items: center } .phone .py-loops { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto; gap: 8px; align-content: center } .phone .py-ring { padding: 4px 2px } .phone .py-ring svg { max-width: 66px } .phone .py-side { display: grid; grid-template-columns: minmax(58px, auto) minmax(0, 1fr); gap: 6px 10px; align-items: center }
.pl .py-ring { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; border-radius: 14px; padding: 10px 2px; font-size: 13px; font-weight: 700 } .pl .py-ring[aria-pressed=true] { background: #eceeee } .py-ring svg { width: 100%; max-width: 112px } .py-ring small { font-size: 12px; font-weight: 500; color: var(--pl-soft); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis }
.py-side { display: flex; flex-direction: column; gap: 8px; justify-content: center; font-size: 13px } .py-side .two { display: grid; grid-template-columns: 1fr 1fr; gap: 6px } .pl .py-side .pl-b { min-height: 32px; font-size: 13px } .pl .py-side .pl-seg { width: 100% } .pl .py-side .pl-seg button { flex: 1; padding: 0 4px; min-height: 30px; font-size: 13px }
.pl .py-room { width: 100%; border-radius: 13px; background: linear-gradient(#fff, #eceeee); box-shadow: var(--pl-lift); display: flex; align-items: center; gap: 14px; padding: 8px 14px; text-align: left; min-height: 0; overflow: hidden } .pl .py-room:hover { background: #fff } .py-room svg { flex: 0 1 auto; height: 100%; max-height: 92px; width: 40% } .py-room b { display: block; font-size: 16px; color: var(--pl-ink) } .py-room span { font-size: 13px; color: var(--pl-soft); line-height: 1.3 } .py-rooms { display: flex; flex-direction: column; gap: 12px } .py-rooms > * { flex: 1 1 0 }
`));

// ======================================================================= notes held
const drum = t => (S().tracks[t] || {}).mode === 3, plays = t => { const m = (S().tracks[t] || {}).mode; return m != null && m !== 4; };
/** a drum's pads are played as the notes from 36 */
const midi = (t, n) => drum(t) ? 36 + n : n;
const show = (n, on) => document.querySelectorAll(`[data-pn="${n}"]`).forEach(e => e.classList.toggle('on', on));
function down(id, t, n, v) { up(id); if (n < 0 || n > 127 || !plays(t)) return; held.set(id, { t, n }); if (M.start) M.start(); M.liveNoteOn(t, midi(t, n), clamp(Math.round(v), 1, 127)); show(n, true); }
function up(id) { const q = held.get(id); if (!q) return; held.delete(id); M.liveNoteOff(q.t, midi(q.t, q.n)); if (![...held.values()].some(x => x.n === q.n)) show(q.n, false); }
const letGo = () => { for (const id of [...held.keys()]) up(id); };
/** the C the letters start from: near where the sound plays, until it is moved */
const base = t => K.oct[t] ?? clamp(Math.floor((G.homeNote(S().tracks[t]) - 4) / 12) * 12, 12, 84);
const shift = d => { const t = G.U.t; letGo(); K.oct[t] = clamp(base(t) + 12 * d, 0, 96); G.paint(); };
const louder = by => { K.touch = clamp(K.touch + by, 1, 127); G.paint(); };
let turned = -1e9; // (when they were switched on: the page shows it a moment after)
const typing = on => { K.type = on; turned = performance.now(); if (!on) letGo(); };
// the letters: taken before the page's own keys, and only while the lamp is lit and on the page
window.addEventListener('keydown', e => {
  if (!K.type || e.metaKey || e.ctrlKey || e.altKey || !G) return; if (!document.querySelector('[data-letters]') && performance.now() - turned > 500 || document.body.classList.contains('roomed') || document.querySelector('.pl-pop') || G.handAt?.(e) === 'browser') return letGo();
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  const c = e.key.toLowerCase(), t = G.U.t, i = (drum(t) ? DRUMS : LETTERS).indexOf(c);
  if (!/^[a-z]$/.test(c)) return;
  // (every letter is the keyboard's while it is on: one that plays nothing runs nothing else either)
  e.preventDefault(); e.stopPropagation();
  if (c === 'c' || c === 'v') return louder(c === 'c' ? -10 : 10);
  if (e.repeat) return;
  if (i < 0) { if (!drum(t) && (c === 'z' || c === 'x')) shift(c === 'z' ? -1 : 1); return; }
  if (drum(t) && i >= Math.min(16, (S().tracks[t].kit || []).length)) return;
  down('key' + e.code, t, drum(t) ? i : base(t) + i, K.touch);
}, true);
window.addEventListener('keyup', e => up('key' + e.code), true); window.addEventListener('blur', letGo);
for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, e => { if (held.has('p' + e.pointerId) || fingers.has(e.pointerId)) { fingers.delete(e.pointerId); up('p' + e.pointerId); if (!fingers.size) P.dragging = false; } }, true);
const fingers = new Set();
/** a surface of keys: pressed, and slid along. Lower down a key is louder */
function playable(box, t) {
  const at = e => { const q = document.elementFromPoint(e.clientX, e.clientY), k = q && q.closest('[data-pn]'); if (!k || !box.contains(k)) return null; const r = k.getBoundingClientRect(); return { n: +k.dataset.pn, v: 45 + 82 * clamp((e.clientY - r.top) / r.height, 0, 1) }; };
  box.dataset.held = ''; // (a key that is held is played: no menu comes of it)
  box.addEventListener('pointerdown', e => { if (e.button) return; const q = at(e); if (!q) return; if (e.target.releasePointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); fingers.add(e.pointerId); P.dragging = true; down('p' + e.pointerId, t, q.n, q.v); });
  box.addEventListener('pointermove', e => { if (!fingers.has(e.pointerId)) return; const q = at(e), was = held.get('p' + e.pointerId); if (!q) return up('p' + e.pointerId); if (!was || was.n !== q.n) down('p' + e.pointerId, t, q.n, q.v); });
  box.addEventListener('keydown', e => { const k = e.target.closest('[data-pn]'); if (!k || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) down('key' + e.code, t, +k.dataset.pn, K.touch); }); return box;
}
const isOn = n => [...held.values()].some(q => q.n === n) ? ' on' : '';
function piano(t, W, c) {
  const from = base(t), whites = clamp(Math.floor(W / 38), 8, 22), box = h('div', { class: 'py-keys', role: 'group', 'aria-label': msg('playing-keys'), style: { '--c': c } }), black = [];
  let top = from; for (let k = 0; top < 127 && (k += window.S88Keybed.black(top) ? 0 : 1) < whites; ++top); // (the last white key there is room for)
  const { keys } = window.S88Keybed.lay(from, top);
  for (const { n, black: dark, x, w: wide } of keys) { const k = n % 12, letter = K.type && n - from < LETTERS.length ? LETTERS[n - from].toUpperCase() : '', a = { type: 'button', 'data-pn': n, tabindex: n === from ? 0 : -1, 'aria-label': NAMES[k] + ' ' + (Math.floor(n / 12) - 1) };
    if (dark) black.push(h('button', { ...a, class: 'py-b' + isOn(n), style: { left: `calc(3px + (100% - 6px) * ${x})`, width: `calc((100% - 6px) * ${wide})` } }, letter && h('b', null, letter)));
    else { box.append(h('button', { ...a, class: 'py-w' + isOn(n) }, letter && h('b', null, letter), k ? '' : h('span', null, window.S88MusicLabels.noteName(n, true)))); } }
  box.append(...black); box.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; const q = box.querySelector(`[data-pn="${+(e.target.dataset.pn || 0) + d}"]`); if (q) { e.preventDefault(); e.stopPropagation(); q.focus(); } }); return playable(box, t);
}
const pads = (t, W, c) => { const names = G.padsOf(S().tracks[t]).slice(0, 16), cols = W > 500 && names.length > 8 ? 8 : 4; return playable(h('div', { class: 'py-pads', role: 'group', 'aria-label': msg('playing-drums'), style: { '--c': c, 'grid-template-columns': `repeat(${cols}, minmax(0, 1fr))` } }, names.map((x, i) => h('button', { type: 'button', 'data-pn': i, class: isOn(i).trim() }, icon(window.S88DrumIcons.of(S().tracks[t].kit[i]), 22), h('span', null, x), K.type && h('small', null, DRUMS[i].toUpperCase())))), t); };

// ======================================================================= recording into the part
const recording = () => !!(M.transport && M.transport.rec);
/** empty notes for a part that rests, to record into. Record itself is no step of undo: they are the beginning of what is played, and
    with nothing played they are gone again */
function emptyFor(k, t, cur) {
  const Doc = window.S88Doc, made = Doc.ready(() => G.act('cell.newNotes', { k, t, open: false })), p = G.patAt(k, t);
  if (!made) return;
  const notes = () => S().tracks[t]?.patterns[p]?.notes.length;
  const heard = (why, ops, recorded) => {
    if (why !== 'engine' || !recorded?.some(o => o.path[0] === 'tracks' && o.path[1] === t && o.path[3] === p)) return;
    const step = Doc.history.find(q => q.ops === recorded);
    if (step) { made.under(step); done(); }
  };
  const done = () => { clearInterval(look); Doc.listeners.splice(Doc.listeners.indexOf(heard), 1); };
  Doc.listeners.push(heard);
  // (what was played last can still be on its way when recording has stopped)
  const start = performance.now(), look = setInterval(() => {
    if (recording() || beginning || M.unheard?.() || performance.now() - start < 1500) return;
    done();
    if (notes() !== 0) return;
    if (S().tracks[t].cur === p) A.editBy([O.set(['tracks', t, 'cur'], cur)], 'PATTERN IN HAND', null, { played: true });
    made.back();
    G.paint();
  }, 100);
}
/** it has been asked for, and the bars before it are being counted */ let beginning = false;
/** the part goes round, with what is played written into it. The page's own repeat is put on, so its button says so too */
async function record() {
  if (counting) return stopCount();
  if (beginning) return;
  if (recording()) { C.exec('transport.rec'); return G.paint(); }
  beginning = true;
  try { await begin(); } finally { beginning = false; }
}
async function begin() {
  const { U, act, play, playing, say, paint } = G;
  const was = S().tracks[U.t].cur;
  if (G.patAt(U.k, U.t) < 0) emptyFor(U.k, U.t, was);
  const p = G.patAt(U.k, U.t);
  if (p < 0) return say(msg('playing-this-part-has-no-room-for'));
  // (the engine writes into the pattern in hand, so this part's is put there: no change to the song a person would undo)
  // An older word from the engine can put the last one back, so it waits until the engine says it has it
  const x = U.t, inHand = () => S().tracks[x].cur === p && (!M.status || !Array.isArray(M.status.cur) || M.status.cur[x] === p);
  for (let i = 0; i < 40 && !inHand(); ++i) { if (S().tracks[x].cur !== p) A.editBy([O.set(['tracks', x, 'cur'], p)], 'PATTERN IN HAND', null, { played: true }); await new Promise(r => setTimeout(r, 25)); }
  // (it stops first, and is heard to have: Play pressed before that is another Stop)
  if (playing()) play();
  for (let i = 0; i < 80 && playing(); ++i) await new Promise(r => setTimeout(r, 25));
  U.loop = true;
  if (K.count && !await countIn(x)) return paint();
  const ahead = early.filter(q => performance.now() - q.when < 220); // (a hand that comes in just before the first beat means the first beat)
  play();
  C.exec('transport.rec');
  if (recording()) for (const q of ahead) first(q, x, p);
  if (!recording()) say(msg('playing-it-can-t-record-here'));
  paint();
}

// ---- the bars that are counted before it: a click on every beat, and its number on the page. It is the page's own click, as nothing plays yet
let counting = null, early = [], ac = null;
function click(high) {
  if (!window.AudioContext) return;
  ac ||= new AudioContext();
  ac.resume();
  const o = ac.createOscillator(), v = ac.createGain(), now = ac.currentTime;
  o.frequency.value = high ? 1760 : 1175;
  v.gain.setValueAtTime(0.22, now);
  v.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  o.connect(v).connect(ac.destination);
  o.start();
  o.stop(now + 0.06);
}
/** true when all of it has been counted, false when Record was pressed again meanwhile */
function countIn(t) {
  const m = S().meter || { num: 4, den: 4 }, beats = m.num || 4, all = K.count * beats, each = 60000 / (S().bpm || 120) * 4 / (m.den || 4), t0 = performance.now() + 30;
  early = [];
  return new Promise(done => {
    counting = { t, left: all, beat: 0, timer: 0, done };
    const beat = k => {
      if (k === all) { counting = null; told(); return done(true); }
      Object.assign(counting, { left: Math.ceil((all - k) / beats), beat: k % beats + 1 });
      click(k % beats === 0);
      told();
      counting.timer = setTimeout(beat, t0 + (k + 1) * each - performance.now(), k + 1);
    };
    counting.timer = setTimeout(beat, 30, 0);
    G.paint();
  });
}
const told = () => { for (const e of document.querySelectorAll('[data-count]')) e.textContent = counting?.beat ? String(counting.beat) : ''; };
function stopCount() { const { timer, done } = counting; clearTimeout(timer); counting = null; told(); done(false); G.U.loop = false; G.paint(); }
/** a note that began just before the first beat is written on it, as long as it is held */
function first(q, t, p) {
  const tr = S().tracks[t], began = performance.now(), n = tr.mode === 3 ? M.padOfKey(tr, q.key) : q.key;
  q.gone = () => {
    const pat = S().tracks[t]?.patterns[p], long = (performance.now() - began) / (60000 / S().bpm) * G.perBar(tr) / 4;
    if (!pat || n < 0) return;
    C.exec('note.add', { notes: [{ s: 0, n, l: tr.mode === 3 ? 1 : clamp(Math.round(long), 1, pat.len), v: q.v }] });
  };
  if (q.up) q.gone();
}
/** all that is played by hand, on a MIDI keyboard, the screen or the letters: (key, loudness or 0) */ const ears = [];
const heardKey = M.playedKey;
M.playedKey = (t, key, v, ...more) => {
  heardKey?.(t, key, v, ...more);
  if (mute) return;
  if (v && counting) early.push({ key, v, when: performance.now() });
  if (!v) for (const q of early) if (q.key === key && !q.up) { q.up = true; q.gone?.(); }
  for (const f of ears) f(key, v);
};
let mute = false;
/** those who want to know that Record was pressed */ const starts = [];

/** for the bar's Record (ui/daw-tracks.js), and for the note editor's own keys (ui/daw-note-record.js) */
window.S88DawRecord = { on: () => recording() || !!counting, notes(g) { G = g; if (!recording() && !counting) for (const f of starts) f(); return record(); }, began(f) { starts.push(f); },
  use(g) { G = g; }, K, typing, shift, base, letGo, counting: () => counting, told, listen(f) { ears.push(f); },
  /** what is only sounded, and not played by a hand */ aside(f) { mute = true; try { return f(); } finally { mute = false; } },
  keys: (t, W, c) => drum(t) ? pads(t, W, c) : piano(t, W, c) };

// ======================================================================= the loops
const WORD = window.S88L10n.table(() => ({
  EMPTY: msg('playing-word-empty'),
  ARMED: msg('playing-word-waits-for-the-bar'),
  REC: msg('playing-word-recording'),
  PLAY: msg('playing-word-playing'),
  DUB: msg('playing-word-adding-to-it'),
  STOP: msg('playing-word-stopped')
})), NEXT = window.S88L10n.table(() => ({
  EMPTY: msg('playing-next-record'),
  ARMED: msg('playing-next-don-t-record'),
  REC: msg('playing-next-play'),
  PLAY: msg('playing-next-play-over-it'),
  DUB: msg('playing-next-keep-it-and-play'),
  STOP: msg('playing-next-play')
}));
const said = l => (l.state === 'PLAY' || l.state === 'DUB') && !G.playing() ? msg('playing-goes-with-the-song') : WORD[l.state] || '', loops = () => M.looper.loops, sel = () => M.looper.sel | 0;
/** where loop k listens, put right just before it records. A change to the song (the sound's send), so one step of undo */
function listen(k) { const m = 'loop+' + performance.now(), s = S(), on = s.loss && s.loss[k] && s.loss[k].on, x = (id, a) => C.exec(id, a, { merge: m });
  if (K.src === 'mic') { if (on) x('loss.source', { k }); x('loop.length', { k, value: K.bars * 16 }); return; }
  s.tracks.forEach((tr, t) => { const now = (tr.lossSends || [])[k] || 0, to = t === G.U.t ? 100 : 0; if (now !== to) x('loss.send', { k, t, value: to }); }); if (!(S().loss && S().loss[k] && S().loss[k].on)) x('loss.source', { k }); x('loss.length', { k, value: Math.max(1, K.bars) * 16, tracks: 1 }); }
function press(k) { const l = A.loopOf(k); if (sel() !== k) C.exec('loop.pick', { k });
  if (l.state === 'EMPTY') { listen(k); if (K.src === 'sound' && !G.playing()) G.play(); C.exec('loop.rec', { k }); } else if (l.state === 'ARMED') C.exec('loop.clear', { k }); else if (l.state === 'PLAY') C.exec('loop.dub', { k }); else C.exec('loop.play', { k }); G.paint(); }
const RING = 2 * Math.PI * 42;
function ring(k) { const l = A.loopOf(k), c = l.state === 'REC' || l.state === 'DUB' || l.state === 'ARMED' ? '#d3270f' : l.state === 'PLAY' ? '#1f9a58' : '#8d9596', inner = l.state === 'EMPTY' || l.state === 'ARMED' ? '<circle cx="60" cy="60" r="13" fill="#d3270f"/>' : l.state === 'REC' || l.state === 'STOP' ? `<path d="M52 45L75 60L52 75Z" fill="${c}"/>` : l.state === 'PLAY' ? '<path d="M60 47V73M47 60H73" stroke="#1c1e21" stroke-width="6" stroke-linecap="round"/>' : '<path d="M46 61L56 71L75 50" fill="none" stroke="#1c1e21" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
  return h('button', { type: 'button', class: 'py-ring', 'data-k': 'loop' + k, 'aria-pressed': String(sel() === k), 'aria-label': msg('playing-loop-state', { index: k + 1, state: said(l), next: NEXT[l.state] || '' }), title: NEXT[l.state], onclick: () => press(k) }, h('span', { style: { display: 'contents' }, html: `<svg viewBox="8 8 104 104" aria-hidden="true"><circle cx="60" cy="60" r="42" fill="none" stroke="#dbe0e0" stroke-width="11"/><circle class="arc" cx="60" cy="60" r="42" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="butt" stroke-dasharray="0 ${RING}" transform="rotate(-90 60 60)"/>${inner}</svg>` }), msg('playing-loop', { index: (k + 1) }), h('small', null, said(l))); }
const state = () => loops().map(l => [l.state, l.undo, l.steps, l.rev, l.layers].join()).join('|') + sel() + G.playing();
function loopBody() {
  const rings = h('div', { class: 'py-rings' }, loops().map((_, k) => ring(k))), side = h('div', { class: 'py-side' }), box = h('div', { class: 'py-loops' }, rings, side), was = state();
  const k = sel(), l = A.loopOf(k), b = (label, id, ic) => h('button', { type: 'button', class: 'pl-b', disabled: !C.when(id, { k }), onclick: () => { C.exec(id, { k }); G.paint(); } }, ic && icon(ic, 14), label);
  const from = P.choice(msg('playing-what-is-recorded'), [['sound', G.nice(S().tracks[G.U.t].name)], ['mic', msg('playing-microphone')]], K.src, v => { K.src = v; if (v === 'sound' && !K.bars) K.bars = 1; G.paint(); }), len = P.choice(msg('playing-length-of-a-new-loop'), [...(K.src === 'mic' ? [[0, msg('playing-free-length')]] : []), [1, msg('count-bars', { count: 1 })], [2, window.S88L10n.number(2)], [4, window.S88L10n.number(4)]], K.bars, v => { K.bars = v; G.paint(); });
  side.append(...(l.state === 'EMPTY' || l.state === 'ARMED' ? [h('b', null, msg('playing-record-from')), from, h('b', null, msg('playing-for')), len] : [h('b', null, msg('playing-loop', { index: (k + 1) })), h('div', { class: 'two' }, b(msg('playing-undo'), 'loop.undo', 'undo'), b(msg('playing-redo'), 'loop.redo', 'redo')), l.state === 'STOP' ? b(msg('playing-play'), 'loop.play', 'play') : b(msg('playing-stop'), 'loop.stop'), b(msg('playing-clear'), 'loop.clear')]));
  const arcs = [...rings.querySelectorAll('.arc')]; let seen = false; const tick = () => { if (!box.isConnected) { if (!seen) requestAnimationFrame(() => box.isConnected && tick()); return; } seen = true; if (state() !== was && !P.dragging) return G.paint(); arcs.forEach((a, i) => { const q = A.loopOf(i), p = q.state === 'EMPTY' || q.state === 'ARMED' ? 0 : clamp(A.loopProgress(i) || 0, 0, 1); a.setAttribute('stroke-dasharray', `${p * RING} ${RING}`); }); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return box;
}

// ======================================================================= the modules
const PIC = { remix: () => { const c = ['#b8740a', '#cf5522', '#27855a', '#1b7d90']; let s = ''; for (let y = 0; y < 4; ++y) for (let x = 0; x < 5; ++x) s += `<rect x="${x * 24 + 1}" y="${y * 20 + 1}" width="21" height="17" rx="4" fill="${c[y]}" opacity="${(x * 3 + y * 5) % 4 ? 0.95 : 0.2}"/>`; return `<svg viewBox="0 0 120 80" aria-hidden="true">${s}</svg>`; },
  decks: () => `<svg viewBox="0 0 120 80" aria-hidden="true">${[30, 90].map((x, i) => `<circle cx="${x}" cy="31" r="28" fill="#24272b"/><circle cx="${x}" cy="31" r="21" fill="none" stroke="#4a4f55"/><circle cx="${x}" cy="31" r="15" fill="none" stroke="#4a4f55"/><circle cx="${x}" cy="31" r="9" fill="${i ? '#1b7d90' : '#cf5522'}"/><circle cx="${x}" cy="31" r="1.8" fill="#fff"/>`).join('')}<path d="M24 72H96" stroke="#b9c0c0" stroke-width="5" stroke-linecap="round"/><rect x="52" y="64" width="16" height="15" rx="4" fill="#1c1e21"/></svg>`,
  tape: () => `<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M30 57H90M8 26L22 70H98L112 26" fill="none" stroke="#8a4a24" stroke-width="3"/>${[30, 90].map(x => `<circle cx="${x}" cy="30" r="26" fill="#d9dede"/><circle cx="${x}" cy="30" r="18" fill="#8a4a24"/><circle cx="${x}" cy="30" r="9" fill="#d9dede"/><circle cx="${x}" cy="30" r="2.5" fill="#24272b"/>`).join('')}<rect x="48" y="60" width="24" height="16" rx="3" fill="#24272b"/></svg>` };
window.S88Daw.plug('moves', g => {
  G = g; const { U, nice, color, act } = g, t = U.t, tr = S().tracks[t], name = nice(tr.name), c = color(t), rec = recording(), list = [], lamp = g.Z.lamp;
  if (g.enter) { const door = (id, title, words, to) => h('button', { type: 'button', class: 'py-room', 'data-k': 'door' + id, onclick: () => { letGo(); g.enter(to || 'room:' + id); } }, h('span', { style: { display: 'contents' }, html: PIC[id]() }), h('span', null, h('b', null, title), words)); list.push({ id: 'live', name: msg('playing-play-it-live'), sections: [{ w: [3, 3, 4], body: () => h('div', { class: 'py-rooms' }, door('remix', msg('rooms-remix'), msg('playing-start-the-song-s-parts-by')), door('decks', msg('rooms-decks'), msg('playing-two-songs-and-a-fader-between')), door('tape', msg('playing-tape-room'), msg('playing-tape-room-about'), 'lab:tape-table')) }] }); }
  if (plays(t)) { const letters = lamp(msg('playing-play-from-the-keys'), K.type, g.Z.LIGHT.in, { 'data-k': 'playkeys', 'data-letters': '', title: msg('playing-keyboard-hint', { name, mode: drum(t) ? 'drums' : 'notes' }), onclick: () => { typing(!K.type); g.paint(); } });
    const step = (d, w, ic) => h('button', { type: 'button', class: 'pl-b', 'aria-label': w, onclick: () => shift(d) }, icon(ic, 13)), oct = !drum(t) && h('span', { class: 'py-oct' }, step(-1, msg('playing-control-an-octave-down'), 'back1'), window.S88MusicLabels.noteName(base(t), true), step(1, msg('playing-control-an-octave-up'), 'fwd'));
    list.push({ id: 'keys', name, acts: [oct, letters], actsW: oct ? 236 : 146, sections: [{ w: [5, 7, 9], body: W => drum(t) ? pads(t, W, c) : piano(t, W, c) }],
      more: () => [{ name: msg('playing-how-it-plays'), list: [knob({ id: 'pyt', label: msg('playing-letters-loudness'), min: 1, max: 127, def: 100, value: K.touch, hue: 'level', shape: 'cap', color: c, set: v => { K.touch = Math.round(v); }, done: g.paint }),
        C.when('midi.web') && h('div', { class: 'g-list' }, lamp(msg('playing-midi-keyboard'), !!A.U.zones.midi, g.Z.LIGHT.in, { title: msg('playing-play-from-a-midi-keyboard-on'), onclick: async () => { await C.exec('midi.web'); g.paint(); } }), lamp(msg('playing-teach-knobs'), window.S88MidiKnobs.teaching, g.Z.LIGHT.in, { 'data-k': 'teach', title: msg('playing-touch-a-knob-on-the-page'), onclick: () => { window.S88MidiKnobs.teach(!window.S88MidiKnobs.teaching); g.paint(); } }))] }] });
    list.push({ id: 'record', name: msg('playing-record'), sections: [{ w: [2, 2, 3], body: () => h('div', { class: 'g-list py-rec' }, h('button', { type: 'button', class: 'pl-b go', 'data-k': 'recgo', 'aria-pressed': String(rec), onclick: record }, h('span', { class: 'dot' }), rec ? msg('playing-stop') : msg('playing-record')), h('p', null, rec ? msg('playing-what-you-play-is-written-into', { part: g.secName(U.k) }) : msg('playing-into-on', { part: g.secName(U.k), name })), lamp(msg('playing-click'), !!M.transport.metro, g.Z.LIGHT.solo, { title: msg('playing-a-click-on-every-beat'), onclick: () => { C.exec('transport.metro'); g.paint(); } })) }],
      more: () => [{ name: msg('playing-as-it-records'), list: [knob({ id: 'pyq', label: msg('playing-straighten'), min: 0, max: 100, def: 100, value: M.transport.quant ?? 100, hue: 'time', shape: 'cap', color: c, format: v => Units.percent(v), about: msg('playing-how-far-a-recorded-note-is'), set: v => { M.transport.quant = Math.round(v); }, done: g.paint })] }] }); }
  const k = sel(), l = A.loopOf(k);
  list.push({ id: 'loops', name: msg('playing-loops'), sections: [{ w: [6, 6, 7], body: loopBody }], more: () => [{ name: msg('playing-loop', { index: (k + 1) }), off: !l.frames, list: [knob({ id: 'lpl', label: msg('playing-level'), min: 0, max: 200, def: 100, value: l.level ?? 100, hue: 'level', shape: 'cap', color: c, format: v => Units.percent(v), set: v => C.exec('loop.level', { k, value: v }), done: g.paint }), knob({ id: 'lpf', label: msg('playing-keeps'), min: 0, max: 100, def: 100, value: l.fade ?? 100, hue: 'time', shape: 'cap', color: c, format: v => Units.percent(v), about: msg('playing-how-much-of-what-is-there'), set: v => C.exec('loop.fade', { k, value: v }), done: g.paint }),
    h('div', { class: 'g-list' }, [[msg('playing-control-half-as-long'), 'loop.half'], [msg('playing-control-twice-as-long'), 'loop.double']].map(([x, id]) => h('button', { type: 'button', class: 'pl-b', disabled: !C.when(id, { k }), onclick: () => { C.exec(id, { k }); g.paint(); } }, x)), lamp(msg('playing-backwards'), !!l.rev, g.Z.LIGHT.solo, { disabled: !C.when('loop.reverse', { k }), onclick: () => { C.exec('loop.reverse', { k }); g.paint(); } }))] }] });
  return list;
});
})();
