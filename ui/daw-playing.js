// Keys and recording in the sound editor (ui/daw-grid.js).
//   Keys           the chosen sound's keys, or a drum kit's pads, for a finger, a mouse, or the computer's letters. The letters
//                  play only while the lamp Play from the keys is lit, so they never fight the page's own. What is played can
//                  be recorded into the chosen part, which goes round while it is
//                  The note editor has the same keys in its own bar (ui/daw-note-record.js), so what is said here is said once
// What is held is kept here, not in what is drawn, so a note still ends when the page is painted under the hand.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, icon } = P, knob = window.S88Controls.control, S = () => M.song;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), LETTERS = 'awsedftgyhujkolp', DRUMS = 'qwertyuiasdfghjk';
const K = { type: false, touch: 100, oct: {}, count: 1 }, held = new Map(); // (held: what holds it, a letter or a finger: { t, n })
let G = null; // (the page's helpers, as last given)

document.head.append(h('style', null, `
.pl .py-keys .on, .pl .py-pads .on { background: var(--c); color: #fff; box-shadow: var(--pl-sunk) } .pl .py-keys .on b, .pl .py-pads .on b { color: #fff }
.py-pads { display: grid; grid-auto-rows: 1fr; gap: 7px; touch-action: none; user-select: none; -webkit-user-select: none } .pl .py-pads button { min-width: 0; border-radius: 10px; background: linear-gradient(#fff, #e6e9e9); box-shadow: var(--pl-lift); font-size: 13px; font-weight: 600; padding: 4px; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px } .py-pads span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .py-pads small { font-size: 12px; font-weight: 700; color: var(--pl-soft) } .py-pads .on small { color: #fff }
.py-oct { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; white-space: nowrap; margin-right: 6px } .py-rec { gap: 10px !important } .pl .py-rec .lamp { min-height: 32px } .pl .py-rec .pl-b { padding: 0 8px !important; width: 100% } .py-rec .dot, .py-dot { flex: none; width: 13px; height: 13px; border-radius: 50%; background: #d3270f } .pl .py-rec .go[aria-pressed=true] { background: #d3270f; color: #fff } .py-rec .go[aria-pressed=true] .dot { background: #fff; border-radius: 3px }
`));

// ======================================================================= notes held
const drum = t => (S().tracks[t] || {}).mode === 3, plays = t => { const m = (S().tracks[t] || {}).mode; return m != null && m !== 4; };
/** a drum's pads are played as the notes from 36 */
const midi = (t, n) => drum(t) ? 36 + n : n, hand = (t, n, a) => C.exec('keys.hear', { t, notes: [midi(t, n)], how: 'hand', ...a });
const show = (n, on) => document.querySelectorAll(`[data-pn="${n}"]`).forEach(e => e.classList.toggle('on', on));
function down(id, t, n, v) { up(id); if (n < 0 || n > 127 || !plays(t)) return; held.set(id, { t, n }); hand(t, n, { vel: clamp(Math.round(v), 1, 127), on: true }); show(n, true); }
function up(id) { const q = held.get(id); if (!q) return; held.delete(id); hand(q.t, q.n, { on: false }); if (![...held.values()].some(x => x.n === q.n)) show(q.n, false); }
const letGo = () => { for (const id of [...held.keys()]) up(id); };
/** the C the letters start from: near where the sound plays, until it is moved */
const keysOf = t => M.octave(S(), S().tracks[t]); // (where a tuning's octave is not twelve keys)
const base = t => { const o = keysOf(t), home = G.homeNote(S().tracks[t]); return K.oct[t] ?? (o ? clamp(o.near(60) + Math.floor((home - o.near(60)) / o.per) * o.per, 0, 127 - o.per) : clamp(Math.floor((home - 4) / 12) * 12, 12, 84)); };
const shift = d => { const t = G.U.t; letGo(); const per = M.perOctave(S(), S().tracks[t]), to = base(t) + per * d; if (per === 12) K.oct[t] = clamp(to, 0, 96); else if (to > -per && to < 128) K.oct[t] = to; G.paint(); };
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
const piano = (t, W, c) => playable(window.S88DawKeys({ track: S().tracks[t], from: base(t), W, colour: c, letters: K.type ? LETTERS : '', isOn }), t);
const pads = (t, W, c) => { const names = G.padsOf(S().tracks[t]).slice(0, 16), cols = W > 500 && names.length > 8 ? 8 : 4; return playable(h('div', { class: 'py-pads', role: 'group', 'aria-label': msg('playing-drums'), style: { '--c': c, 'grid-template-columns': `repeat(${cols}, minmax(0, 1fr))` } }, names.map((x, i) => h('button', { type: 'button', 'data-pn': i, class: isOn(i).trim() }, icon(window.S88DrumIcons.of(S().tracks[t].kit[i]), 22), h('span', null, x), K.type && h('small', null, DRUMS[i].toUpperCase())))), t); };

// ======================================================================= recording into the part (ui/os/app/record-notes.js)
const recording = () => !!(M.transport && M.transport.rec), Take = A.notesTake, counting = () => Take.counting();
/** the part goes round, with what is played written into it. Pressed again, it stops */
function record() {
  const { U, stopTake } = G;
  if (!Take.on()) stopTake?.();
  const done = C.exec('transport.rec', Take.on() ? {} : { k: U.k, t: U.t, count: K.count });
  G.paint();
  return done;
}
/** the number of the beat that is counted */
const told = () => { const now = counting(); for (const e of document.querySelectorAll('[data-count]')) e.textContent = now?.beat ? String(now.beat) : ''; };
let counted = false;
Take.told = () => { told(); if (!G || counted && counting()) return; counted = !!counting(); G.paint(); };
/** all that is played by hand, on a MIDI keyboard, the screen or the letters: (key, loudness or 0) */ const ears = [];
const heardKey = M.playedKey;
M.playedKey = (t, key, v, ...more) => {
  heardKey?.(t, key, v, ...more);
  if (mute) return;
  for (const f of ears) f(key, v);
};
let mute = false;
/** those who want to know that Record was pressed */ const starts = [];

/** for the bar's Record (ui/daw-tracks.js), and for the note editor's own keys (ui/daw-note-record.js) */
window.S88DawRecord = { on: () => Take.on(), notes(g) { G = g; if (!Take.on()) for (const f of starts) f(); return record(); }, began(f) { starts.push(f); },
  cards, use(g) { G = g; }, K, typing, shift, base, letGo, counting, told, listen(f) { ears.push(f); },
  /** what is only sounded, and not played by a hand */ aside(f) { mute = true; try { return f(); } finally { mute = false; } },
  keys: (t, W, c) => drum(t) ? pads(t, W, c) : piano(t, W, c) };

function cards(g) {
  G = g; const { U, nice, color } = g, t = U.t, tr = S().tracks[t], name = nice(tr.name), c = color(t), rec = recording(), list = [], lamp = g.Z.lamp;
  if (plays(t)) { const letters = lamp(msg('playing-play-from-the-keys'), K.type, g.Z.LIGHT.in, { 'data-k': 'playkeys', 'data-letters': '', title: msg('playing-keyboard-hint', { name, mode: drum(t) ? 'drums' : 'notes' }), onclick: () => { typing(!K.type); g.paint(); } });
    const step = (d, w, ic) => h('button', { type: 'button', class: 'pl-b', 'aria-label': w, onclick: () => shift(d) }, icon(ic, 13)), oct = !drum(t) && h('span', { class: 'py-oct' }, step(-1, msg('playing-control-an-octave-down'), 'back1'), window.S88MusicLabels.noteName(base(t), true, S().tracks[t]), step(1, msg('playing-control-an-octave-up'), 'fwd'));
    list.push({ id: 'keys', name, acts: [oct, letters], actsW: oct ? 236 : 146, sections: [{ w: [5, 7, 9], body: W => drum(t) ? pads(t, W, c) : piano(t, W, c) }],
      more: () => [{ name: msg('playing-how-it-plays'), list: [knob({ id: 'pyt', label: msg('playing-letters-loudness'), min: 1, max: 127, def: 100, value: K.touch, hue: 'level', shape: 'cap', color: c, set: v => { K.touch = Math.round(v); }, done: g.paint }),
        C.when('midi.web') && h('div', { class: 'g-list' }, lamp(msg('playing-midi-keyboard'), !!A.U.zones.midi, g.Z.LIGHT.in, { title: msg('playing-play-from-a-midi-keyboard-on'), onclick: async () => { await C.exec('midi.web'); g.paint(); } }), lamp(msg('playing-teach-knobs'), window.S88MidiKnobs.teaching, g.Z.LIGHT.in, { 'data-k': 'teach', title: msg('playing-touch-a-knob-on-the-page'), onclick: () => { window.S88MidiKnobs.teach(!window.S88MidiKnobs.teaching); g.paint(); } }))] }] });
    list.push({ id: 'record', name: msg('playing-record'), sections: [{ w: [2, 2, 3], body: () => h('div', { class: 'g-list py-rec' }, h('button', { type: 'button', class: 'pl-b go', 'data-k': 'recgo', 'aria-pressed': String(rec), onclick: record }, h('span', { class: 'dot' }), rec ? msg('playing-stop') : msg('playing-record')), h('p', null, rec ? msg('playing-what-you-play-is-written-into', { part: g.secName(U.k) }) : msg('playing-into-on', { part: g.secName(U.k), name })), lamp(msg('playing-click'), !!M.transport.metro, g.Z.LIGHT.solo, { title: msg('playing-a-click-on-every-beat'), onclick: () => { C.exec('transport.metro'); g.paint(); } })) }],
      more: () => [{ name: msg('playing-as-it-records'), list: [knob({ id: 'pyq', label: msg('playing-straighten'), min: 0, max: 100, def: 100, value: M.transport.quant ?? 100, hue: 'time', shape: 'cap', color: c, format: v => Units.percent(v), about: msg('playing-how-far-a-recorded-note-is'), set: v => { C.exec('transport.quant', { value: v }); }, done: g.paint })] }] }); }
  return list;
}
})();
