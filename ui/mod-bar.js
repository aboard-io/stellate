// WHAT MOVES A SOUND, ALWAYS AT HAND: the four LFOs of the chosen sound (of the chosen drum, in a kit) as chips in the bar of Clip, Devices
// and Mixer (ui/daw-dock.js), each with its own wave running in it and how many things it moves. Beside them a chip that has the other
// movers: the envelopes, how hard, which key, the mod wheel, pressure and chance. On a phone there is one chip, which has them all.
// A chip is dragged onto what it is to move (ui/mod-drag.js); a press opens its settings. The chips are made once and told of changes:
// their waves (ui/mod-live.js) go on through every other view.
// Defines window.S88ModBar: a function of the page's helpers (g), which gives { bar(), paint() }
(function () {
'use strict';
const W = window, M = W.S88, V = W.S88Movers, L = W.S88ModLive, P = W.S88Plain, msg = W.S88L10n.t, { h, icon } = P;
const WIDE = 36, HIGH = 18, POINTS = 36;
const NS = 'http://www.w3.org/2000/svg';
/** the small pictures of what is no wave */
const SIGNS = { 1: 'M2 15L9 3l5 6h12l8 6', 9: 'M2 15L6 3l8 5h12l8 7', 5: 'M18 2v11M12 8l6 6 6-6M8 17h20', 6: 'M4 3h28v12H4zM13 15V9M23 15V9', 7: 'M13 2h10v14H13zM13 7h10M13 11h10', 15: 'M18 1v6M14 4l4 4 4-4M6 12c6 5 18 5 24 0', 8: 'M8 3h12v12H8zM12 7h.01M16 11h.01M24 6h6M24 12h6',
  30: 'M9 3a6 6 0 1 0 .01 0M12 6l14 4M26 6h7v8h-7z' };

const line = pts => pts.map((v, i) => (i ? 'L' : 'M') + (1 + i / (pts.length - 1) * (WIDE - 2)).toFixed(1) + ' ' + (HIGH / 2 - v * (HIGH / 2 - 2)).toFixed(1)).join('');
/** an LFO's wave, one turn of it, as far up and down as it goes */
function wave(l) {
  const far = (l.depth ?? 100) / 100;
  return line(M.lfoPicture(l, 1, POINTS).map(v => (l.uni ? (v + 1) / 2 : v) * far));
}

// ======================================================================= one chip
/** a wave and a dot that goes along it: put(phase, value). The dot is a picture over the wave's, so that it moves alone (ui/kit/frames.js) */
function waved() {
  const svg = (what, cls) => {
    const s = document.createElementNS(NS, 'svg'), x = document.createElementNS(NS, what);
    s.setAttribute('viewBox', `0 0 ${WIDE} ${HIGH}`); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); s.append(x);
    return [s, x];
  };
  const [wave, path] = svg('path'), [dot, disc] = svg('circle', 'mvdot'), pic = h('em', { class: 'mvwave' }, wave, dot);
  window.S88Frames.alone(dot);
  disc.setAttribute('r', '3'); disc.setAttribute('cy', String(HIGH)); dot.style.display = 'none';
  return { pic, path, dot, put: (phase, value) => { dot.style.transform = window.S88Frames.over((1 + phase * (WIDE - 2)) / WIDE, 0.5 + value * (HIGH / 2 - 2) / HIGH); } };
}
function waveChip(id) {
  const drawing = waved(), name = h('span'), count = h('small', { 'aria-hidden': 'true' });
  const e = h('button', { type: 'button', class: 'mvchip lfo', 'data-held': '', 'data-k': id, 'aria-description': msg('mod-chip-keys') }, drawing.pic, name, count);
  return { ...drawing, e, name, count };
}
W.S88ModBar = g => {
const { U } = g, D = W.S88ModDrag(g), chips = new Set();
/** whose the chips are: the chosen track, and its chosen drum */
// (a track of notes only has the sound of the one that it plays)
const whose = () => { const into = g.TR.midiInto(U.t), t = into < 0 ? U.t : into, tr = M.song.tracks[t]; return { t, pad: tr?.mode === 3 ? Math.min(U.pad, (tr.kit || []).length - 1) : -1, tr }; };
/** the rod of a Machine Builder is there where the song has one */
const ROD = 30, rodded = tr => !!tr?.host?.state?.parts?.some?.(p => p.kind === 'rod');
// (its own machine's; or, for a track with no rod of its own, the first that the song has: Engine::fourthAhead)
const reached = tr => rodded(tr) || !!M.song.tracks.some(rodded);
function chip(src) {
  const i = V.lfo(src), { e, name, count, path, dot, put } = waveChip('mover.' + src);
  if (i < 0) { e.classList.remove('lfo'); path.setAttribute('d', SIGNS[src] || ''); dot.remove(); }
  const open = () => { const { t, pad } = whose(); P.closeMenu(); D.settingsOf(t, pad, src); };
  const off = () => e.getAttribute('aria-disabled') === 'true';
  D.grab(e, src, open);
  e.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || off()) return; ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) D.pick(document.querySelector(`.mvbar [data-k="mover.${src}"]`) || e, src); });
  // (what a hand presses is heard as it goes up; this is Space, and a screen reader)
  e.addEventListener('click', ev => { if (!ev.detail && !off()) open(); });
  e.addEventListener('contextmenu', ev => { ev.preventDefault(); ev.stopPropagation(); if (!off()) open(); });
  // (what it moves is lit while the hand or the keys are on it)
  for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) { e.addEventListener(on, () => L.light(src)); e.addEventListener(off, () => L.light(null)); }
  let key = '', drawn = '';
  // (one that moves nothing stands still: it has a wave, and no place on it)
  const me = { e, src, show() {
    const { t, pad, tr } = whose(); if (src === ROD) e.style.display = reached(tr) ? '' : 'none';
    const p = V.sound({ t, pad }), l = p?.lfo?.[i] || M.DEFAULTS.lfo, none = !p || tr.mode === 4;
    const n = none ? 0 : (p.mod || []).filter(r => V.uses(r, src)).length;
    const now = [W.S88L10n.lang(), t, pad, tr?.name, n, none, !!U.modOpen && U.modOpen.t === t, i >= 0 && W.S88Moving?.chosen(t, pad) === i, i >= 0 && JSON.stringify(l)].join('|');
    if (now === key) return;
    key = now;
    name.replaceChildren(...(i >= 0 ? [h('i', null, msg('mod-lfo') + ' '), String(i + 1)] : [V.name(src)]));
    count.textContent = n || '';
    const used = n > 0;
    e.classList.toggle('idle', !used); e.classList.toggle('chosen', i >= 0 && W.S88Moving?.chosen(t, pad) === i);
    if (!used) dot.style.display = 'none';
    e.setAttribute('aria-disabled', String(none));
    const of = pad >= 0 ? g.nice(M.song.tracks[t].kit[pad].name || '') : g.nice(tr?.name || '');
    e.setAttribute('aria-label', msg('mod-chip', { source: V.name(src), name: of, count: n }));
    e.title = none ? msg('mod-none-here') : msg('mod-chip-title', { source: V.name(src), name: of });
    if (i >= 0) { path.setAttribute('d', wave(l)); drawn = ''; L.each(e, used ? draw : null); }
  } };
  function draw(now) {
    const { t, pad } = whose(), l = V.sound({ t, pad })?.lfo?.[i] || M.DEFAULTS.lfo;
    // (nothing runs: there is no place on the wave to show)
    dot.style.display = now == null ? 'none' : '';
    if (now == null) return;
    const x = L.lfo(t, pad, i, now), chance = L.RANDOM.has(l.shape);
    // (chance has no shape of its own: its line is what it has given, up to now)
    if (chance && x.step !== drawn) { drawn = x.step; path.setAttribute('d', line(x.past)); }
    put(chance ? 1 : x.phase, x.value);
  }
  chips.add(me);
  me.show();
  return e;
}
/** the others, or on a phone all of them, in a sheet that they are taken up from */
function sheet(at, all) {
  const { t, pad, tr } = whose(), of = pad >= 0 ? tr.kit[pad].name : tr.name;
  const box = h('div', { class: 'mvsheet mvbar' }, h('h4', null, msg('mod-move-of', { name: g.nice(of || '') })),
    all && h('div', { class: 'mvset' }, V.LFOS.map(chip)), h('div', { class: 'mvset' }, V.OTHERS.filter(src => src !== ROD || all).map(chip)));
  P.menu(at, [box], { label: msg('mod-chips') });
}

// ======================================================================= the bar
function bar() {
  const more = h('button', { type: 'button', class: 'mvchip more', 'data-k': 'movers.more', 'aria-haspopup': 'menu', onclick: e => sheet(e.currentTarget, false) }, icon('plus', 14), h('span'));
  // (a phone has one, with the wave of the first LFO that moves something)
  const one = h('button', { type: 'button', class: 'mvchip one', 'data-k': 'movers.all', 'aria-haspopup': 'menu', onclick: e => sheet(e.currentTarget, true) }, h('span'));
  const { pic, path, dot, put } = waved();
  one.prepend(pic);
  let key = '';
  chips.add({ e: one, show() {
    const { t, pad, tr } = whose(), p = V.sound({ t, pad });
    const i = tr?.mode === 4 ? -1 : V.LFOS.findIndex(src => p?.mod?.some(r => V.uses(r, src)));
    const l = p?.lfo?.[Math.max(0, i)] || M.DEFAULTS.lfo, now = [W.S88L10n.lang(), t, pad, i, JSON.stringify(l)].join('|');
    for (const e of [one, more]) e.hidden = tr?.mode === 4;
    if (now === key) return;
    key = now;
    dot.style.display = 'none';
    L.each(one, i < 0 ? null : time => {
      dot.style.display = time == null ? 'none' : '';
      if (time == null) return;
      const x = L.lfo(t, pad, i, time);
      put(x.phase, x.value);
    });
    path.setAttribute('d', wave(l));
    one.lastChild.textContent = '1\u20134';
    more.lastChild.textContent = msg('mod-more');
    for (const e of [one, more]) { e.setAttribute('aria-label', msg('mod-chips')); e.title = msg('mod-chips'); }
  } });
  const el = h('div', { class: 'mvbar', role: 'group', 'aria-label': msg('mod-chips') }, V.LFOS.map(chip), chip(ROD), more, one);
  for (const c of chips) c.show();
  return el;
}
/** show the chip of SRC, once the page it is on is there, and say TEXT: a phone has them all in one sheet */
function point(src, text, times = 0) {
  const seen = k => [...document.querySelectorAll(`.mvbar [data-k="${k}"]`)].find(e => e.getClientRects().length), chip = seen('mover.' + src), all = seen('movers.all');
  if (!chip && !all) { if (times < 20) setTimeout(() => point(src, text, times + 1), 150); return; }
  if (chip) chip.focus(); else sheet(all, true);
  g.say(text);
}
return {
  bar, drag: D, point: (src, text) => setTimeout(() => point(src, text), 450),
  paint() { for (const c of chips) if (c.e.isConnected) c.show(); else chips.delete(c); },
};
};
Object.assign(W.S88ModBar, { waveChip, wave, line });
})();
