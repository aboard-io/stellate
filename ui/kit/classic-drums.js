// A DRUM MACHINE'S STEPS ON ITS PANEL (docs/CLASSICS.md): sixteen buttons for the voice in hand, and a window with all of its
// voices. As on a line machine's panel (classic-line.js) there is no other sequencer: a step is a note of the track's own
// pattern, in the piano roll a moment later, and the other way round.
//
//   R.read(pattern, voices)            for each voice, its steps: null, or {a: accent, r: how often it is struck, was: the note}
//   R.put(pattern, voices, k, s, on)   the pattern's notes with voice K's step S on or off
//   R.accent(pattern, s, on)           with every note of step S accented or not, as these machines have it
//   R.lane(o), R.bind(el, o), R.tick   drawn, and their hands
//   R.mount(el, track, o)              the whole machine, for the instrument window
(function (root) {
'use strict';
const PT = () => root.S88Parts, HW = () => root.S88HwControls, M = () => root.S88, Doc = () => root.S88Doc, O = () => root.S88Ops, H = () => root.S88Hosts, DM = () => root.S88DrumMachines, CL = () => root.S88Classics;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), px = v => String(Math.round(v * 100) / 100), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PER = 16, ACCENT = -1, LENGTHS = [8, 12, 16, 24, 32, 48, 64], padOf = (n, voices) => ((n % voices) + voices) % voices, KEY = 36; // (in a pattern a note is its pad's number; a key counts from 36)

function read(pat, voices) {
  const out = Array.from({ length: voices }, () => Array(pat.len).fill(null));
  for (const q of pat.notes) if (q.s < pat.len) out[padOf(q.n, voices)][q.s] = { a: q.a ? 1 : 0, r: q.r || 1, was: q };
  return out;
}
const accented = (pat, s) => { const here = pat.notes.filter(q => q.s === s); return here.length > 0 && here.every(q => q.a); };
function put(pat, voices, k, s, on, more = {}) {
  const rest = pat.notes.filter(q => !(q.s === s && padOf(q.n, voices) === k)); if (!on) return rest;
  const was = pat.notes.find(q => q.s === s && padOf(q.n, voices) === k);
  return rest.concat([was ? { ...was, ...more } : M().note({ s, n: k, l: 1, v: 100, a: accented(pat, s) ? 1 : 0, ...more })]).sort((a, b) => a.s - b.s || a.n - b.n);
}
const accent = (pat, s, on) => pat.notes.map(q => (q.s === s ? { ...q, a: on ? 1 : 0 } : q));

// ======================================================================= the steps, drawn
/** what is set on a panel and is no part of the song: the voice in hand, the page, accents on steps with nothing on them yet */
const state = { voice: 0, page: 0, wait: new Set(), seen: null, drawn: '' };
const pattern = t => { const tr = M().song.tracks[t], p = clamp(tr.cur || 0, 0, tr.patterns.length - 1); return { tr, p, pat: tr.patterns[p] }; };
const word = (t, x, y, o = {}) => root.S88ClassicLine.word(t, x, y, o), button = o => root.S88ClassicLine.button(o);
/** o: {track, machine, order (the voices as the panel has them), x, y, left, col, row, colours: [four], ink: {on, accent, off, beat}, caps: {on, off}, shape} */
function lane(o) {
  const { tr, p, pat } = pattern(o.track), V = o.machine.voices, n = M().padsOf(tr), all = read(pat, n), pages = Math.ceil(pat.len / PER), ink = [], out = [], over = [], glass = []; state.page = clamp(state.page, 0, pages - 1); if (state.voice >= V.length) state.voice = 0;
  const from = state.page * PER, col = o.col, L = o.left, row = o.row, order = o.order, wT = 14, wH = order.length * row + 6, yL = wT + wH + 12, yS = yL + 16;
  // the window: every voice of these sixteen steps
  let marks = '';
  order.forEach((k, r) => {
    const y = wT + 3 + r * row, on = k === state.voice; if (on) marks += `<rect x="${L - 34}" y="${px(y)}" width="${PER * col + 38}" height="${row}" class="cl-row"/>`;
    glass.push(word(V[k][1], L - 10, y + row / 2 + 1.8, { anchor: 'end', size: 4.4 }));
    for (let c = 0; c < PER && from + c < pat.len; ++c) { const s = all[k][from + c], x = L + c * col, w = col - 5; marks += `<rect x="${px(x + 2.5)}" y="${px(y + 1.4)}" width="${px(s && s.a ? w : s ? w * 0.72 : 2.4)}" height="${px(row - 2.8)}" rx="1" class="${s ? s.a ? 'is-hard' : 'is-on' : 'is-off'}${c % 4 ? '' : ' is-beat'}"/>`; }
  });
  out.push(`<div class="cl-plate cl-inset cl-window ${PT().metal('satin')}" style="left:${L - 36}px;top:${wT}px;width:${PER * col + 42}px;height:${wH}px;${PT().plate(o.glass || '#131417', 4, 'satin')}"></div>`);
  out.push(`<svg class="cl-map" data-cl-map aria-hidden="true" style="top:0;left:0;width:${L + PER * col + 6}px;height:${wT + wH}px"><rect class="cl-head" data-cl-head x="0" y="${wT + 1}" width="${col}" height="${wH - 2}" visibility="hidden"/>${marks}</svg>`);
  // the sixteen
  const V0 = state.voice === ACCENT ? null : V[state.voice], mine = V0 ? all[state.voice] : null, name = V0 ? V0[0] : 'ACCENT';
  for (let c = 0; c < PER; ++c) {
    const i = from + c, x = L + c * col, mid = x + col / 2, there = i < pat.len, on = there && (mine ? !!mine[i] : accented(pat, i) || state.wait.has(i)), hard = !!(mine && mine[i] && mine[i].a), cap = o.colours[Math.floor(c / 4) % 4];
    out.push(`<i class="pt-lamp cl-run${on ? ' is-lit' : ''}" data-cl-lamp="${i}" data-on="${on ? 1 : 0}" style="left:${px(mid - 5)}px;top:${yL}px;--v:${on ? 0.8 : 0};${PT().lamp('#ff2a1a')}" aria-hidden="true"></i>`);
    out.push(`<button type="button" class="cl-pad${o.tile ? ' is-tile' : ''}${on ? ' is-on' : ''}" data-cl-step="${i}" aria-pressed="${on}" aria-label="${esc(`${name} step ${i + 1}${hard ? ', accented' : ''}`)}"${there ? '' : ' disabled'} style="left:${px(mid - (o.tile ? 29 : 17))}px;top:${yS + (o.tile ? 2 : 0)}px;--cap:${cap};--pt-at:${PT().ink(o.tile ? 'cl-tile' : 'cl-pad', cap)}"></button>`);
    if (mine && mine[i] && mine[i].was.f) over.push(word('FLAM', mid, yS + 25, { size: 4.4 })); else if (mine && mine[i] && mine[i].r > 1) over.push(word('×' + mine[i].r, mid, yS + 24, { size: 4.6 }));
    ink.push(word(String(i + 1), mid, yS + 56, { size: 5 }));
  }
  if (from + PER > pat.len) ink.push(`<path class="cl-end" d="M${L + (pat.len - from) * col},${yL}V${yS + 50}"/>`);
  // the pattern, down the left
  const small = (x, y, attr, label, what, more = {}) => { const way = /pat([-+])"$/.exec(attr); if (way) ink.push(`<path class="cl-way" d="${way[1] === '-' ? `M${x + 13.8},${y + 8.6}l-3.6,3.4l3.6,3.4` : `M${x + 10.2},${y + 8.6}l3.6,3.4l-3.6,3.4`}"/>`); if (/new/.test(attr)) ink.push(`<path class="cl-way" d="M${x + 12},${y + 8.4}v7.2m-3.6,-3.6h7.2"/>`);
    out.push(button({ x, y, attr, name: what, cap: o.caps.off, ...more })); if (label) ink.push(word(label, x + 28, y + 14, { anchor: 'start', size: 5 })); };
  const X = 14; ink.push(word('PATTERN', X, wT + 10, { anchor: 'start', size: 4.6 })); small(X - 4, wT + 16, 'data-cl-do="pat-"', '', 'The pattern before', { off: p < 1 }); ink.push(word(tr.patterns.length > 1 ? `${pat.name} ${p + 1}/${tr.patterns.length}` : pat.name, X + 46, wT + 30, { size: 6 }));
  small(X + 72, wT + 16, p < tr.patterns.length - 1 ? 'data-cl-do="pat+"' : 'data-cl-do="new"', '', p < tr.patterns.length - 1 ? 'The next pattern' : 'A new pattern');
  small(X - 4, wT + 50, 'data-cl-do="len"', pat.len + ' STEPS', pat.len + ' steps', { tip: 'Press for the next of 8, 12, 16, 24, 32, 48 and 64' });
  small(X - 4, wT + 78, 'data-cl-do="page"', `${from + 1}-${Math.min(pat.len, from + PER)}`, `Steps ${from + 1} to ${Math.min(pat.len, from + PER)}`, { tip: 'The next sixteen', off: pages < 2 });
  small(X - 4, wT + 106, 'data-cl-do="clear"', 'CLEAR', 'Clear ' + name, { tip: 'Clears ' + name + ' from the pattern' });
  if (o.flam) small(X - 4, wT + 134, 'data-cl-do="flam"', 'FLAM', 'Flam', { press: !!state.flam, on: !!state.flam, cap: state.flam ? o.caps.on : o.caps.off, tip: 'A step pressed now is struck twice, FLAM apart' });
  ink.push(word(name, L - 44, yS + 24, { anchor: 'end', size: 7 })); ink.push(word('STEPS', L - 44, yS + 36, { anchor: 'end', size: 4.6 }));
  const lit = `--on:${o.ink.on};--hard:${o.ink.accent};--off:${o.ink.off};`;
  return `<div class="cl-lane cl-drums" style="left:${o.x}px;top:${o.y}px;width:${L + PER * col + 10}px;height:${yS + 62}px;${lit}" role="group" aria-label="The pattern's steps">${out.join('')}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg><svg class="pt-ink cl-glass" aria-hidden="true">${glass.join('')}</svg>${over.length ? `<svg class="pt-ink cl-over" aria-hidden="true">${over.join('')}</svg>` : ''}</div>`;
}
const playing = () => !!(M().status && M().status.transport && M().status.transport.playing);
const strike = (t, k, vel = 100) => { if (M().start) M().start(); const n = KEY + k; M().noteOn(t, n, vel); setTimeout(() => M().noteOff(t, n), 60); };

function bind(el, o) {
  const box = el.querySelector('.cl-lane'); if (!box) return; const t = o.track, map = box.querySelector('[data-cl-map]');
  const dispatch = (notes, label, merge) => { const { p } = pattern(t); Doc().dispatch([O().set(['tracks', t, 'patterns', p, 'notes'], notes)], { label, merge }); };
  const redraw = () => root.S88Type.at(box, again), again = () => { const a = document.activeElement, keep = a && box.contains(a) ? [...a.attributes].find(x => /^data-cl-/.test(x.name)) : null, n = document.createElement('div'); state.seen = pattern(t).pat; n.innerHTML = lane(o); el.querySelector('.cl-lane').replaceWith(n.firstChild); bind(el, o); voices(el);
    if (keep) { const b = el.querySelector(`.cl-lane [${keep.name}="${CSS.escape(keep.value)}"]`); if (b) b.focus({ preventScroll: true }); } };
  o.redraw = redraw; state.seen = pattern(t).pat;
  const set = (k, s, on, merge) => {
    const { tr, pat } = pattern(t), n = M().padsOf(tr);
    if (k === ACCENT) { if (on) state.wait.add(s); else state.wait.delete(s); if (pat.notes.some(q => q.s === s)) { state.wait.delete(s); dispatch(accent(pat, s, on), 'ACCENT', merge); } return; }
    const more = state.wait.has(s) ? { a: 1 } : {}; if (on) state.wait.delete(s); if (state.flam && on) more.f = DM().flamOf(tr); dispatch(put(pat, n, k, s, on, more), o.machine.voices[k][0], merge); if (on && !playing()) strike(t, k, more.a ? 120 : 96);
  };
  const isOn = (k, s) => { const { tr, pat } = pattern(t); return k === ACCENT ? accented(pat, s) || state.wait.has(s) : (x => !!x && (!state.flam || !!x.was.f))(read(pat, M().padsOf(tr))[k][s]); }; // (with FLAM in hand a step is on when it is a flam)
  // a press turns a step; drawn across, the others are made as the first was. All one step back
  let drag = null; const paint = (k, s) => { if (!drag || drag.done.has(k + ':' + s) || s >= pattern(t).pat.len) return; drag.done.add(k + ':' + s); if (isOn(k, s) !== drag.on) set(k, s, drag.on, drag.merge); };
  const cell = ev => { const r = map.getBoundingClientRect(), k = r.width / parseFloat(map.style.width), x = (ev.clientX - r.left) / k - o.left, y = (ev.clientY - r.top) / k - 17, c = Math.floor(x / o.col), v = Math.floor(y / o.row); return v < 0 || v >= o.order.length ? null : { k: o.order[v], s: c >= 0 && c < PER ? state.page * PER + c : -1 }; };
  const begin = (ev, k, s, where) => {
    if (ev.button) return; ev.preventDefault(); drag = { on: !isOn(k, s), done: new Set(), merge: 'drums ' + t + ' ' + Date.now() }; paint(k, s);
    const move = e => { const at = where(e); if (at) paint(at.k, at.s); }, up = () => { for (const [n, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) document.removeEventListener(n, f); drag = null; redraw(); };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  };
  box.addEventListener('pointerdown', ev => {
    const b = ev.target.closest('[data-cl-step]');
    if (b && !b.disabled) { b.focus({ preventScroll: true }); if (ev.altKey) { ev.preventDefault(); one(+b.dataset.clStep); return; } begin(ev, state.voice, +b.dataset.clStep, e => { const q = document.elementFromPoint(e.clientX, e.clientY), d = q && q.closest('[data-cl-step]'); return d && { k: state.voice, s: +d.dataset.clStep }; }); return; }
    if (map.contains(ev.target)) { const at = cell(ev); if (!at) return; if (at.s < 0 || at.s >= pattern(t).pat.len) { pick(at.k); return; } state.voice = at.k; begin(ev, at.k, at.s, e => { const q = cell(e); return q && q.s >= 0 ? q : null; }); }
  });
  /** one voice's step accented by itself */
  const one = s => { const { tr, pat } = pattern(t), k = state.voice, now = k !== ACCENT && read(pat, M().padsOf(tr))[k][s]; if (!now) return; dispatch(put(pat, M().padsOf(tr), k, s, true, { a: now.a ? 0 : 1 }), 'ACCENT'); redraw(); };
  const pick = o.pick = k => { state.voice = k; if (k !== ACCENT && !playing()) strike(t, k); redraw(); };
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; if (d.clStep != null) { if (ev.detail === 0) { const s = +d.clStep; set(state.voice, s, !isOn(state.voice, s)); redraw(); } return; }
    const { tr, p, pat } = pattern(t), go = q => { if (M().queuePattern) M().queuePattern(t, q); if (!playing()) Doc().dispatch([O().set(['tracks', t, 'cur'], q)], { label: 'PATTERN', history: false }); state.page = 0; };
    switch (d.clDo) {
      case 'pat-': go(p - 1); break; case 'pat+': go(p + 1); break;
      case 'new': if (tr.patterns.length < 64) { const n = tr.patterns.length; Doc().dispatch(root.S88Edits.addPattern(M().song, t, root.S88Edits.nextPatternName(tr), pat.len), { label: 'NEW PATTERN' }); go(n); } break;
      case 'len': Doc().dispatch(root.S88Edits.setPatternLength(M().song, t, p, LENGTHS.find(n => n > pat.len) || LENGTHS[0]), { label: 'STEPS' }); break;
      case 'page': state.page = (state.page + 1) % Math.ceil(pat.len / PER); break;
      case 'flam': state.flam = !state.flam; break;
      case 'clear': { state.wait.clear(); const n = M().padsOf(tr), k = state.voice; dispatch(k === ACCENT ? pat.notes.map(q => ({ ...q, a: 0 })) : pat.notes.filter(q => padOf(q.n, n) !== k), 'CLEAR'); break; }
      default: return;
    }
    redraw();
  });
  box.addEventListener('keydown', ev => {
    const b = ev.target.closest('[data-cl-step]'); if (!b || ev.metaKey || ev.ctrlKey || ev.altKey) return; const s = +b.dataset.clStep;
    if (ev.key === 'a') one(s); else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { const q = box.querySelector(`[data-cl-step="${s + (ev.key === 'ArrowRight' ? 1 : -1)}"]`); if (q && !q.disabled) q.focus({ preventScroll: true }); }
    else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { const all = [ACCENT, ...o.order], i = all.indexOf(state.voice); state.voice = all[(i + (ev.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]; redraw(); } else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);
}
/** which voice is in hand, on its button */
const voices = el => el.querySelectorAll('[data-cl-voice]').forEach(b => { const on = +b.dataset.clVoice === state.voice; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
function tick(el, o) {
  const t = o.track, tr = M().song.tracks[t]; if (!tr || !DM().of(tr)) return; const { pat } = pattern(t), at = playing() && M().playSteps ? Math.floor(M().playSteps[t]) : -1, step = at >= 0 ? at % pat.len : -1;
  if (pat !== state.seen && !document.querySelector('.cl-drums:active')) { state.seen = pat; o.redraw(); }
  if (step >= 0 && Math.floor(step / PER) !== state.page && !el.querySelector('.cl-lane').contains(document.activeElement) && !el.querySelector('.cl-drums:active')) { state.page = Math.floor(step / PER); o.redraw(); }
  const box = el.querySelector('.cl-lane'); if (o.lit === step && o.box === box) return; o.lit = step; o.box = box; const head = box.querySelector('[data-cl-head]'), c = step - state.page * PER;
  head.setAttribute('visibility', step >= 0 && c >= 0 && c < PER ? 'visible' : 'hidden'); head.setAttribute('x', o.left + c * o.col);
  box.querySelectorAll('[data-cl-lamp]').forEach(l => { const on = (l.dataset.on === '1') !== (Number(l.dataset.clLamp) === step); l.classList.toggle('is-lit', on); l.style.setProperty('--v', on ? 0.8 : 0); }); // (the step that plays turns its lamp over)
}

// ======================================================================= the machine, in the instrument window
let page = null; const SAYS = { 'TIME.SHUFFLE': v => Math.round(50 + v * 2.5) + '%', 'TIME.FLAM': v => Math.round(10 + v * 2.8) + ' ms' };
function mount(el, track) {
  const m = DM().of(M().song.tracks[track]); if (!m) return; const W = { el, track, id: m.id, k: 1, fit: true }; page = W; if (!state.at || state.at !== track) { state.at = track; state.voice = 0; state.page = 0; } state.wait.clear();
  el.innerHTML = '<div class="rk-page"><div class="rk-view"><div class="rk-size"><div class="rk-case is-classic"></div></div></div></div>';
  const view = el.querySelector('.rk-view'), size = el.querySelector('.rk-size'), box = el.querySelector('.rk-case'), face = { spec: CL().defs[m.id], unit: m.id, name: m.name, module: { knobs: H().params(M().song, track).map(p => ({ name: p.module + ' ' + p.label, node: p.module, param: p.label, value: p.value, p })) } };
  box.innerHTML = CL().html(face, { dial: k => ({ min: k.p.min, max: k.p.max, scale: 1, step: 0.1, unit: '', key: k.p.key }), reading: (v, q) => (SAYS[q.key] ? SAYS[q.key](v) : (Math.round(v * 10) / 10).toFixed(1)), track, machine: m }); CL().bind(box, face, track, m);
  const scale = k => { W.k = k; box.style.transform = `scale(${k})`; PT().near(box, k * root.devicePixelRatio > PT().LO); size.style.width = box.offsetWidth * k + 'px'; size.style.height = box.offsetHeight * k + 'px'; };
  const fit = () => { W.fit = true; const w = box.offsetWidth, h = box.offsetHeight; scale(view.clientWidth < 600 ? clamp((view.clientHeight - 16) / h, 0.6, 1.2) : clamp(Math.min((view.clientWidth - 4) / w, (view.clientHeight - 4) / h), 0.6, 1.8)); };
  if (root.S88Zoom) root.S88Zoom.bind(el, { view: () => view, box: () => box, scale: () => W.k, size: k => { W.fit = false; scale(clamp(k, 0.3, 4)); }, step: way => { W.fit = false; scale(clamp(W.k * (way > 0 ? 1.2 : 1 / 1.2), 0.3, 4)); }, all: fit, busy: () => false, min: 0.3, max: 4 });
  new ResizeObserver(() => { if (W.fit && box.isConnected) fit(); }).observe(view); fit();
}
root.S88ClassicDrums = { read, put, accent, accented, lane, bind, tick, voices, mount, state, ACCENT };
})(typeof window !== 'undefined' ? window : globalThis);
