// WRITING BY PLAYING, in the note editor (ui/daw-notes.js): two ways, and the keys for both.
//   Step   a place in the grid waits. What is played is written there, as long as the step says, and the place goes on when the
//          keys are let go; keys held together are a chord. Space rests, Enter ties, Backspace takes the last one back, the
//          arrows move the place. It works while nothing plays, and while the part goes round
//   Keys   the computer's letters and the keys on the page play the sound (ui/daw-playing.js, which has the letters, the count and
//          Record itself). With Record they are written as they are played
// A MIDI keyboard, the letters and the page's own keys are all heard in one place: S88DawRecord.listen. Every note is written by a
// command. Defines window.S88DawNoteRecord, a function of the note editor's helpers (g).
(function () {
'use strict';
const msg = window.S88L10n.t, M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, D = () => window.S88DawRecord, { h, icon, slider, choice } = P;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), round2 = v => Math.round(v * 100) / 100;
Object.assign(P.ICONS, {
  recstep: { lines: 'M3 19h18M4 15h4v-4h4V7h4V4h4M16 11v5M13.500 13.500h5' }, reckeys: { lines: 'M3 6h18v12H3zM9 6v7M15 6v7M9 13v5M15 13v5' },
  steprest: { lines: 'M10 4l5 5-4 4 5 5c-3-1-5 0-4 3' }, steptie: { lines: 'M4 9h5v6H4zM15 9h5v6h-5zM6.500 18c3 3 8 3 11 0' }, stepback: { lines: 'M9 6L3 12l6 6h12V6zM12.500 9.500l5 5M17.500 9.500l-5 5' },
  metronome: { lines: 'M8.500 3h7L19 21H5zM12 16l6-10M7 16h10' }, growlonger: { lines: 'M3 6v12M7 12h13M16 8l4 4-4 4' },
});
document.head.append(h('style', null, `
.nerec { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; flex: none; padding: 6px 12px; border-radius: 6px; background: #e9eded; box-shadow: inset 3px 0 0 #d3270f; font-size: 14px }
.nerec > .set { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; flex: 3 1 480px; min-width: 0 } .nerec label { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; white-space: nowrap }
.nerec .py-keys, .nerec .py-pads { flex: 0 1 380px; min-width: 0; height: 78px; box-sizing: border-box } .pl .nerec .py-w { padding-bottom: 5px; gap: 3px; flex-direction: row; justify-content: center; align-items: flex-end } .pl .nerec .py-w span { font-size: 11px } .pl .nerec .py-pads button { padding: 0 3px; gap: 0; border-radius: 6px } .nerec .py-pads { gap: 3px } .pl .nerec .py-pads svg { display: none }
.pl .nerec .pl-b { display: inline-flex; align-items: center; gap: 6px } .pl .nerec .pl-b[aria-pressed=true], .pl .nebar .pl-b[aria-pressed=true] { background: var(--c); color: #fff; box-shadow: var(--pl-sunk) } .nerec .pl-seg button { padding: 0 9px }
.pl .nerec .pl-b, .pl .nerec .pl-seg button { min-height: 33px } .nerec .vel { width: 84px } .nerec .at { font-weight: 700; min-width: 84px; font-variant-numeric: tabular-nums } .nerec .full { color: #b3260a } .nerec kbd, .nebar kbd { font: inherit; font-size: 12px; font-weight: 600; color: var(--pl-soft) } .pl .nerec [aria-pressed=true] kbd { color: inherit }
.pl .nebar .nerecord[aria-pressed=true] { background: #d3270f; color: #fff } .nerecord .dot { flex: none; width: 12px; height: 12px; border-radius: 50%; background: #d3270f } .nerecord[aria-pressed=true] .dot { background: #fff; border-radius: 3px }
.necount { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); z-index: 5; min-width: 78px; padding: 6px 12px; border-radius: 12px; background: #1c1e21; color: #fff; font-size: 60px; line-height: 1; font-weight: 700; font-style: normal; text-align: center; pointer-events: none } .necount:empty { display: none }
@media (pointer: coarse) { .nerec .py-keys b, .nerec .py-pads small, .nerec kbd { display: none } .nerec .py-keys, .nerec .py-pads { height: 96px } }
@media (pointer: coarse) { .pl .nerec .pl-b, .pl .nerec .pl-seg button { min-height: var(--tap) } .nerec .touched { display: none } }
@media (max-width: 820px) { .nerec { padding: 6px } .nerec > .set, .nerec .py-keys, .nerec .py-pads { flex: 1 0 100% } .nerec > .set { gap: 6px; justify-content: space-between } .nerec .at { min-width: 0 } .pl .nerec .pl-b { padding: 0 8px !important } .nerec .negroup { gap: 4px } }`));

/** the lengths a step can have: its name, and how many quarters it is */
const LONG = [['1/4', 1], ['1/8', 0.5], ['1/16', 0.25], ['1/32', 0.125]];
const V = { on: false, long: '1/16', as: '', grow: false, key: '', at: 0, done: [] };
/** the open editor, as it was last made */ let x = null;
/** the keys that are down, and what they have written: { s, ns, id } */ const held = new Set(); let chord = null, turns = 0;

window.S88DawNoteRecord = g => {
const alive = () => !!x && x.alive(), size = () => x.pat().len, step = () => x.beat * LONG.find(l => l[0] === V.long)[1] * (V.as === 'TRIPLET' ? 2 / 3 : V.as === 'DOTTED' ? 1.5 : 1);
const at = n => n.s + (n.o || 0) / 100, near = (a, b) => Math.abs(a - b) < 0.02;
const find = q => q.ns.map(n => x.pat().notes.findIndex(o => o.n === n && near(at(o), q.s))).filter(i => i >= 0);
/** the page shows it: at once on the grid, and the words with the next painting */
const show = () => { if (!alive()) return; x.see(V.at, V.done.at(-1)?.ns?.[0]); x.redraw(); const say = document.querySelector('.nerec .at'); if (say) say.replaceWith(whereabouts()); if (!P.dragging) g.paint(); };
const full = () => V.at >= size() - 0.02;
/** room for something so long at the place, made if the part may grow. False: there is none */
function room(s, l, id) {
  if (s + l <= size() + 0.02) return true;
  if (V.grow) { const to = Math.min(256, Math.ceil((s + l - 0.02) / x.spb) * x.spb); if (to > size()) x.run('pattern.length', { value: to }, id); }
  return s < size() - 0.02;
}
function down(key, v) {
  const n = x.drum ? M.padOfKey(x.tr, key) : key;
  if (n < 0) return;
  if (!held.size || !chord) { held.clear(); chord = { s: V.at, ns: [], id: 'step' + (++turns) + performance.now(), l: step() }; }
  const { s, id, l } = chord;
  if (!room(s, l, id)) { chord = null; show(); return; }
  held.add(key);
  const whole = clamp(Math.round(s), 0, size() - 1), row = x.pitch.nearest(whole, n);
  if (chord.ns.includes(row)) return;
  chord.ns.push(row);
  x.run('note.add', { notes: [{ s: whole, o: Math.round((s - whole) * 100), n, l: x.drum ? 1 : round2(Math.min(l, size() - s)), v }] }, id, 'STEP RECORD');
  x.redraw();
}
function up(key) {
  if (!held.delete(key) || held.size || !chord) return;
  V.done.push({ s: chord.s, ns: chord.ns, l: chord.l });
  V.at = chord.s + chord.l;
  chord = null;
  show();
}
const does = {
  rest() { if (!room(V.at, step(), null)) return show(); V.done.push({ s: V.at, l: step() }); V.at += step(); show(); },
  /** the last one goes on through this step */
  tie() {
    const top = V.done.at(-1), last = top?.tied || top, l = step(), id = 'tie' + (++turns) + performance.now();
    if (!last?.ns || x.drum || !room(V.at, l, id)) return show();
    x.run('notes.set', { to: find(last).map(i => [i, { l: round2(Math.min(V.at + l, size()) - last.s) }]) }, id, 'TIE');
    V.done.push({ s: V.at, l, tied: last }); V.at += l; show();
  },
  back() {
    const last = V.done.pop();
    if (!last) { V.at = Math.max(0, V.at - step()); return show(); }
    V.at = last.s;
    const own = last.tied || last, idxs = own.ns ? find(own) : [];
    if (last.tied) { if (idxs.length) x.run('notes.set', { to: idxs.map(i => [i, { l: round2(last.s - own.s) }]) }); } else if (idxs.length) x.run('notes.erase', { idxs });
    show();
  },
  go(d) { V.at = clamp(round2(V.at + d * step()), 0, size()); V.done = []; show(); },
  to(s) { V.at = clamp(s, 0, size()); V.done = []; show(); },
};
D()?.listen((key, v) => { if (!V.on || !alive()) return; if (v) down(key, v); else up(key); });
D()?.began(() => { if (alive() && !D().K.type && !A.U.zones.midi) { D().typing(true); g.paint(); } if (V.on) { V.on = false; g.paint(); } });

/** Step on or off. The letters come with it, and go with it if it brought them */ let brought = false;
function turn(on) {
  V.on = on; held.clear(); chord = null; V.done = [];
  if (on && D().K.type === false) { brought = true; D().typing(true); } else if (!on && brought) { brought = false; D().typing(false); }
  if (on && x) { const first = x.pat().notes[x.sel()[0]]; if (first) V.at = at(first); if (M.transport?.rec) C.exec('transport.rec'); x.see(V.at); }
  g.paint();
}
// the keys of Step, before the page's own. The letters are ui/daw-playing.js's
window.addEventListener('keydown', e => {
  if (!V.on || !alive() || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.pl-pop') || e.target.closest?.('input, textarea, select, [contenteditable], [role=slider]')) return;
  const f = { ' ': does.rest, Backspace: does.back, Delete: does.back, ArrowLeft: () => does.go(-1), ArrowRight: () => does.go(1), Escape: () => turn(false), Enter: e.target.closest?.('button') ? null : does.tie }[e.key];
  if (!f) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key !== 'Escape' || !e.repeat) f();
}, true);

// ======================================================================= what is seen of it
const key = (label, k, on, go, o = {}) => h('button', { type: 'button', class: 'pl-b' + (o.cls || ''), 'data-k': k, 'aria-pressed': on == null ? null : String(!!on), 'aria-label': o.say, title: o.title, disabled: o.off,
  onclick: e => { go(); if (e.detail) document.activeElement?.blur?.(); } }, o.sign, label && h('span', null, label), o.key && h('kbd', null, o.key));
/** for the bar: Record, Step, Keys */
function buttons(now) {
  x = now;
  const id = [x.t, x.pi, x.heardAt].join('.');
  if (V.key !== id) Object.assign(V, { key: id, at: 0, done: [] });
  if (!D()) return null;
  D().use(g);
  const { K } = D(), on = D().on();
  return h('div', { class: 'negroup', role: 'group', 'aria-label': msg('notes-by-playing') },
    key(msg('playing-record'), 'ne:rec', on, () => { x.front(); D().notes(g); }, { cls: ' nerecord', sign: h('span', { class: 'dot' }), title: msg('notes-record-about') }),
    key(msg('notes-step-record'), 'ne:step', V.on, () => { x.front(); turn(!V.on); }, { sign: icon('recstep', 18, 1.9), title: msg('notes-step-about') }),
    key(msg('playing-keys'), 'ne:keys', K.type, () => { x.front(); brought = false; D().typing(!K.type); g.paint(); }, { sign: icon('reckeys', 18, 1.9), title: msg('notes-keys-about') }));
}
function whereabouts() {
  if (full()) return h('span', { class: 'at full', role: 'status' }, msg('notes-step-full'));
  // (as the bar says where the song is: bar, beat, and which quarter of the beat, with a + when it is between two)
  const b = Math.floor(V.at / x.spb + 1e-4), left = (V.at - b * x.spb) / x.beat, beat = Math.floor(left + 1e-4), part = (left - beat) * 4, whole = Math.floor(part + 1e-3);
  return h('span', { class: 'at', role: 'status' }, msg('notes-step-at', { place: [b + 1, beat + 1, whole + 1].join('.') + (part - whole > 0.01 ? '+' : '') }));
}
/** after a part has been recorded more than once round: which time round is kept */
function taken() {
  // (the page asks before it has opened any notes)
  if (!x || D().on()) return null;
  const { t, pi } = x, n = A.takes.of(t, pi).length, now = A.takes.now(t, pi);
  const one = (i, label) => h('button', { type: 'button', 'data-k': i < 0 ? 'take:all' : 'take:' + i, 'aria-pressed': String(i === now), onclick: () => { x.run('take.use', i < 0 ? {} : { i }, 'takes+' + A.takes.id()); g.paint(); } }, label);
  return n > 1 && h('div', { class: 'negroup' }, h('b', null, msg('notes-take')), h('div', { class: 'pl-seg', role: 'group', 'aria-label': msg('notes-take') }, one(-1, msg('notes-take-all')), Array.from({ length: n }, (_, i) => one(i, String(i + 1)))));
}
/** under the bar, while one of them is on: how it is written, and the keys */
function strip(W) {
  const took = D() && taken();
  if (!D() || !V.on && !D().K.type && !took) return null;
  const { K } = D(), live = !V.on, c = x.col, out = took ? [took] : [];
  if (took && live && !K.type) return h('div', { class: 'nerec', role: 'group', 'aria-label': msg('notes-by-playing') }, h('div', { class: 'set' }, out));
  if (V.on) out.push(whereabouts(),
    choice(msg('notes-step-length'), LONG.map(([w]) => [w, w]), V.long, v => { V.long = v; g.paint(); }),
    choice(msg('notes-step-kind'), [['', msg('notes-step-plain')], ['TRIPLET', msg('notes-step-triplet')], ['DOTTED', msg('notes-step-dotted')]], V.as, v => { V.as = v; g.paint(); }),
    key(msg('notes-step-grow'), 'step:grow', V.grow, () => { V.grow = !V.grow; g.paint(); }, { sign: icon('growlonger', 16, 1.9), title: msg('notes-step-grow-about') }),
    h('div', { class: 'negroup' }, key(msg('notes-step-rest'), 'step:rest', null, does.rest, { sign: icon('steprest', 16, 1.9), key: msg('notes-key-space') }),
      !x.drum && key(msg('notes-step-tie'), 'step:tie', null, does.tie, { sign: icon('steptie', 16, 1.9), key: '↵', title: msg('notes-step-tie-about') }), key(msg('notes-step-back'), 'step:back', null, does.back, { sign: icon('stepback', 16, 1.9), key: '⌫', title: msg('notes-step-back-about') })));
  if (!x.drum) out.push(h('div', { class: 'negroup' }, key('', 'keys:down', null, () => D().shift(-1), { sign: icon('back1', 14), say: msg('playing-control-an-octave-down'), key: 'Z' }), h('b', null, window.S88MusicLabels.noteName(D().base(x.t), true, x.tr)), key('', 'keys:up', null, () => D().shift(1), { sign: icon('fwd', 14), say: msg('playing-control-an-octave-up'), key: 'X' })));
  out.push(h('label', { class: 'touched' }, msg('notes-loudness'), h('span', { class: 'vel' }, slider({ id: 'ne.touch', label: msg('playing-letters-loudness'), value: K.touch, min: 1, max: 127, def: 100, color: c, set: v => { K.touch = Math.round(v); }, done: g.paint }))));
  if (live) out.push(key(msg('playing-click'), 'ne:click', !!M.transport.metro, () => { C.exec('transport.metro'); g.paint(); }, { sign: icon('metronome', 16, 1.9), title: msg('playing-a-click-on-every-beat') }),
    h('label', { title: msg('playing-how-far-a-recorded-note-is') }, msg('notes-quantise'), h('span', { class: 'vel' }, slider({ id: 'ne.quant', label: msg('notes-quantise'), value: M.transport.quant ?? 100, min: 0, max: 100, def: 100, color: c, format: v => window.S88Units.percent(v), set: v => { C.exec('transport.quant', { value: v }); }, done: g.paint }))),
    h('label', null, msg('recording-count-in'), choice(msg('recording-count-in'), [[0, msg('notes-off')], [1, msg('count-bars', { count: 1 })], [2, msg('count-bars', { count: 2 })]], K.count, v => { K.count = +v; g.paint(); })));
  return h('div', { class: 'nerec', role: 'group', 'aria-label': msg('notes-by-playing'), ...(K.type && { 'data-letters': '' }) }, h('div', { class: 'set' }, out), D().keys(x.t, W < 820 ? W - 12 : 380, c));
}
/** the place that waits, over the notes: as wide as what is written next, from the top of the grid to its foot */
function over(c, H) {
  if (!V.on) return;
  // (what Undo has taken away is no more what was written last)
  for (let last = V.done.at(-1); last?.ns && !find(last).length && !chord; last = V.done.at(-1)) { V.done.pop(); V.at = last.s; }
  const X = x.x(Math.min(V.at, size())), w = full() ? 0 : Math.max(6, x.x(step()));
  c.save(); c.fillStyle = 'rgba(211, 39, 15, .13)'; c.fillRect(X, 0, w, H); c.fillStyle = '#d3270f'; c.fillRect(full() ? X - 3 : X, 0, 3, H); c.restore();
}
/** its mark in the ruler */
function mark(c) { if (!V.on) return; const X = x.x(Math.min(V.at, size())); c.save(); c.fillStyle = '#d3270f'; c.beginPath(); c.moveTo(X - 7, 2); c.lineTo(X + 7, 2); c.lineTo(X, 14); c.fill(); c.restore(); }
return { buttons, strip, over, mark, turn, to: s => { does.to(Math.floor(s / step() + 1e-4) * step()); }, get on() { return V.on; }, open: () => !!D() && (V.on || D().K.type || !!taken()), count: () => h('i', { class: 'necount', 'data-count': '', 'aria-live': 'assertive' }) };
};
window.S88DawNoteRecord.taking = () => V.on && !!x && x.alive();
})();
